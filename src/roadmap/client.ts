import { z } from 'zod'
import skill from '../../.agents/skills/learning-roadmap/SKILL.md?raw'
import { DeepSeekKeySchema } from './credentials'
import { readDeepSeekDraft, type RoadmapPreview } from './deepSeekStream'
import { GenerationError, RoadmapDraftSchema, RoadmapSchema, TopicSchema, trustedWebUrl, type Roadmap, type RoadmapSource } from './schema'

const DEEPSEEK_URL = 'https://api.deepseek.com'
const RESULT_LIMIT = 12
const DRAFT_FORMAT = JSON.stringify(z.toJSONSchema(RoadmapDraftSchema))
const searchResponse = z.object({ results: z.array(z.unknown()) })
const searchResult = z.object({ title: z.string(), url: z.string(), summary: z.string(), snippet: z.string() })

type SearchSource = RoadmapSource & { evidence: string }
export type SearchSummary = { count: number; titles: string[] }
export type GenerationUpdate =
  | { type: 'planning'; search: SearchSummary }
  | { type: 'preview'; preview: RoadmapPreview }

function extractSources(payload: unknown) {
  const response = searchResponse.safeParse(payload)
  if (!response.success) throw new GenerationError('search')
  const sources: SearchSource[] = []
  const seen = new Set<string>()
  for (const raw of response.data.results.slice(0, RESULT_LIMIT)) {
    const row = searchResult.safeParse(raw)
    if (!row.success) continue
    const { title, url, summary, snippet } = row.data
    const href = trustedWebUrl(url)
    const label = title.trim().slice(0, 280)
    const evidence = (summary.trim() || snippet.trim()).slice(0, 800)
    if (!href || href.length > 2000 || !label || !evidence || seen.has(href)) continue
    seen.add(href)
    sources.push({ id: `source-${sources.length + 1}`, title: label, url: href, evidence })
  }
  if (!sources.length) throw new GenerationError('search')
  return sources
}

export async function requestRoadmap(apiKey: string, topic: string, signal: AbortSignal, onUpdate: (update: GenerationUpdate) => void, request = fetch): Promise<Roadmap> {
  const key = DeepSeekKeySchema.safeParse(apiKey)
  if (!key.success) throw new GenerationError('unconfigured')
  const target = TopicSchema.safeParse(topic)
  if (!target.success) throw new GenerationError('bad_request')

  async function post(path: '/v1/tools/search' | '/chat/completions', data: object) {
    signal.throwIfAborted()
    let response: Response
    try {
      response = await request(`${DEEPSEEK_URL}${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key.data}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        cache: 'no-store',
        signal,
      })
    } catch {
      signal.throwIfAborted()
      throw new GenerationError('unavailable')
    }
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined)
      throw new GenerationError(response.status === 401 ? 'unconfigured' : response.status === 402 ? 'balance' : response.status === 429 ? 'rate_limit' : 'unavailable')
    }
    return response
  }

  // Search accepts at most 128 Unicode code points; planning keeps the full goal.
  const query = Array.from(target.data.replace(/\s+/gu, ' ')).slice(0, 128).join('').trimEnd()
  const search = await post('/v1/tools/search', { query, count: RESULT_LIMIT, need_content: false })
  let results: unknown
  try { results = await search.json() } catch {
    signal.throwIfAborted()
    throw new GenerationError('search')
  }
  signal.throwIfAborted()
  const sources = extractSources(results)
  const shortTitle = (title: string) => title.length <= 64 ? title : `${title.slice(0, 63)}…`
  onUpdate({ type: 'planning', search: { count: sources.length, titles: sources.slice(0, 2).map(({ title }) => shortTitle(title)) } })

  const response = await post('/chat/completions', {
    model: 'deepseek-flash',
    thinking: { type: 'enabled' },
    reasoning_effort: 'high',
    response_format: { type: 'json_object' },
    stream: true,
    max_tokens: 16_000,
    messages: [
      { role: 'system', content: `${skill}\n\n按此 JSON Schema 输出单个 JSON 对象，安全拒绝除外：\n${DRAFT_FORMAT}` },
      { role: 'user', content: JSON.stringify({ topic: target.data, research: { sources } }) },
    ],
  })
  if (!response.body || !response.headers.get('Content-Type')?.toLowerCase().startsWith('text/event-stream')) {
    void response.body?.cancel().catch(() => undefined)
    throw new GenerationError('unavailable')
  }
  const candidate = await readDeepSeekDraft(response.body, signal, (preview) => onUpdate({ type: 'preview', preview }))
  signal.throwIfAborted()
  const draft = RoadmapDraftSchema.safeParse(candidate)
  if (!draft.success) throw new GenerationError('invalid_result')
  const referenced = new Set(draft.data.stages.flatMap(({ nodes }) => nodes.flatMap(({ resources }) => resources.map(({ sourceId }) => sourceId))))
  const cited = sources.filter(({ id }) => referenced.has(id)).map(({ id, title, url }) => ({ id, title, url }))
  const result = RoadmapSchema.safeParse({ ...draft.data, version: 1, sources: cited })
  if (!result.success) throw new GenerationError('invalid_result')
  return result.data
}
