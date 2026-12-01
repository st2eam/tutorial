import { readFile } from 'node:fs/promises'
import { z } from 'zod'
import {
  RoadmapDraftSchema, RoadmapSchema, trustedWebUrl,
  type GenerationFailure, type Roadmap, type RoadmapSource,
} from '../src/roadmap/schema.ts'

const DEEPSEEK_URL = 'https://api.deepseek.com'
const MODEL = 'deepseek-flash'
const SKILL = new URL('../.agents/skills/learning-roadmap/SKILL.md', import.meta.url)
const RESULT_LIMIT = 12
const DRAFT_FORMAT = JSON.stringify(z.toJSONSchema(RoadmapDraftSchema))
const searchResponse = z.object({ results: z.array(z.unknown()) })
const searchResult = z.object({ title: z.string(), url: z.string(), summary: z.string(), snippet: z.string() })
const chatResponse = z.object({ choices: z.array(z.object({
  finish_reason: z.string(),
  message: z.object({ content: z.string().nullable() }),
})).min(1) })
const refusal = z.strictObject({ refusal: z.literal(true) })

export class GenerationError extends Error {
  readonly code: GenerationFailure

  constructor(code: GenerationFailure) {
    super(code)
    this.code = code
  }
}

type Research = { sources: (RoadmapSource & { evidence: string })[] }
export interface ResearchProvider {
  search(topic: string, signal: AbortSignal): Promise<Research>
  plan(topic: string, research: Research, signal: AbortSignal): Promise<unknown>
}

function extractResearch(payload: unknown): Research {
  const response = searchResponse.safeParse(payload)
  if (!response.success) throw new GenerationError('search')
  const sources: Research['sources'] = []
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
  return { sources }
}

export function createProvider(apiKey: string | undefined, request = fetch): ResearchProvider {
  const key = apiKey?.trim()
  if (!key) throw new GenerationError('unconfigured')

  async function post(path: '/v1/tools/search' | '/chat/completions', data: object, signal: AbortSignal, invalid: GenerationFailure): Promise<unknown> {
    const response = await request(`${DEEPSEEK_URL}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      redirect: 'error',
      signal,
    })
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined)
      throw new GenerationError(response.status === 401 ? 'unconfigured' : 'unavailable')
    }
    try {
      return await response.json()
    } catch {
      signal.throwIfAborted()
      throw new GenerationError(invalid)
    }
  }

  return {
    async search(topic, signal) {
      // Search accepts at most 128 Unicode code points. Planning keeps the full goal.
      const query = Array.from(topic.trim().replace(/\s+/gu, ' ')).slice(0, 128).join('').trimEnd()
      return extractResearch(await post('/v1/tools/search', { query, count: RESULT_LIMIT, need_content: false }, signal, 'search'))
    },
    async plan(topic, research, signal) {
      const skill = await readFile(SKILL, 'utf8')
      const payload = await post('/chat/completions', {
        model: MODEL,
        thinking: { type: 'enabled' },
        reasoning_effort: 'high',
        response_format: { type: 'json_object' },
        stream: false,
        max_tokens: 16_000,
        messages: [
          { role: 'system', content: `${skill}\n\n按此 JSON Schema 输出单个 JSON 对象，安全拒绝除外：\n${DRAFT_FORMAT}` },
          { role: 'user', content: JSON.stringify({ topic, research }) },
        ],
      }, signal, 'invalid_result')
      const response = chatResponse.safeParse(payload)
      if (!response.success) throw new GenerationError('invalid_result')
      const { finish_reason: finish, message: { content } } = response.data.choices[0]
      if (finish === 'content_filter') throw new GenerationError('refusal')
      if (finish === 'aborted' || finish === 'insufficient_system_resource') throw new GenerationError('unavailable')
      if (finish !== 'stop' || !content?.trim()) throw new GenerationError('invalid_result')
      let result: unknown
      try {
        result = JSON.parse(content)
      } catch {
        throw new GenerationError('invalid_result')
      }
      if (refusal.safeParse(result).success) throw new GenerationError('refusal')
      return result
    },
  }
}

export async function generateRoadmap(provider: ResearchProvider, topic: string, signal: AbortSignal, onPlanning: () => void): Promise<Roadmap> {
  const research = await provider.search(topic, signal)
  signal.throwIfAborted()
  if (!research.sources.length) throw new GenerationError('search')
  onPlanning()
  const draft = RoadmapDraftSchema.safeParse(await provider.plan(topic, research, signal))
  signal.throwIfAborted()
  if (!draft.success) throw new GenerationError('invalid_result')
  const referenced = new Set(draft.data.stages.flatMap(({ nodes }) => nodes.flatMap(({ resources }) => resources.map(({ sourceId }) => sourceId))))
  const sources = research.sources.filter(({ id }) => referenced.has(id)).map(({ id, title, url }) => ({ id, title, url }))
  const result = RoadmapSchema.safeParse({ ...draft.data, version: 1, sources })
  if (!result.success) throw new GenerationError('invalid_result')
  return result.data
}
