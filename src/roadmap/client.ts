import { z } from 'zod'
import { DeepSeekKeySchema } from './credentials'
import { readDeepSeekDraft, readDeepSeekResult, type ModelPhase, type RoadmapPreview } from './deepSeekStream'
import { moduleRevisionPrompt } from './generationPrompt'
import { ModelOutputError, type ModelValidationIssue } from './roadmapDiagnostics'
import {
  GenerationError, RevisionFeedbackSchema, RoadmapModuleContentSchema, trustedWebUrl,
  type Roadmap, type RoadmapModuleContent, type RoadmapSource,
} from './schema'

const DEEPSEEK_URL = 'https://api.deepseek.com'
const RESULT_LIMIT = 12
const MAX_REPAIRS = 2
const searchResponse = z.object({ results: z.array(z.unknown()) })
const searchResult = z.object({ title: z.string(), url: z.string(), summary: z.string(), snippet: z.string() })

export type SearchSource = RoadmapSource & { evidence: string }
type SearchParameters = { query: string; count: number; need_content: boolean }
export type SearchCall = { parameters: SearchParameters; sources?: SearchSource[] }
export type GenerationUpdate =
  | { type: 'searching'; search: SearchCall }
  | { type: 'planning'; search: SearchCall }
  | { type: 'retry'; retry: number; maxRetries: number }
  | { type: 'preview'; preview: RoadmapPreview }
  | { type: 'model'; phase: ModelPhase }
  | { type: 'reasoning'; text: string }
export type ModuleRevisionInput = { levelId: string; moduleId: string; feedback: string }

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
  return sources
}

export function deepSeekPost(apiKey: string, signal: AbortSignal, request: typeof fetch) {
  const key = DeepSeekKeySchema.safeParse(apiKey)
  if (!key.success) throw new GenerationError('unconfigured')
  return async function post(path: '/v1/tools/search' | '/chat/completions', data: object) {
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
}

async function completionStream(response: Response) {
  if (response.body && response.headers.get('Content-Type')?.toLowerCase().startsWith('text/event-stream')) return response.body
  void response.body?.cancel().catch(() => undefined)
  throw new GenerationError('unavailable')
}

type Post = ReturnType<typeof deepSeekPost>
type Notify = (event: GenerationUpdate) => void

export async function searchMaterials(post: Post, topic: string, signal: AbortSignal, notify: Notify) {
  const query = Array.from(topic.replace(/\s+/gu, ' ')).slice(0, 128).join('').trimEnd()
  const parameters = { query, count: RESULT_LIMIT, need_content: false } as const
  signal.throwIfAborted()
  notify({ type: 'searching', search: { parameters } })
  const response = await post('/v1/tools/search', parameters)
  let results: unknown
  try { results = await response.json() } catch {
    signal.throwIfAborted()
    throw new GenerationError('search')
  }
  signal.throwIfAborted()
  const sources = extractSources(results)
  if (sources.length) notify({ type: 'planning', search: { parameters, sources } })
  return { parameters, sources }
}

export type ModelStep<T> = {
  prompt: string
  input: object
  validate: (raw: unknown) => T
  preview?: boolean
  compact?: boolean
}

export async function generateObject<T>(
  post: Post, signal: AbortSignal, notify: Notify, step: ModelStep<T>,
): Promise<T> {
  let issues: ModelValidationIssue[] | undefined
  for (let attempt = 1; ; attempt++) {
    signal.throwIfAborted()
    const repair = issues && { previousAttempt: attempt - 1, issues }
    try {
      const response = await post('/chat/completions', {
        model: 'deepseek-flash',
        thinking: { type: 'enabled' },
        reasoning_effort: step.compact ? 'low' : 'high',
        response_format: { type: 'json_object' },
        stream: true,
        max_tokens: step.compact ? 6000 : 16_000,
        messages: [
          { role: 'system', content: step.prompt + (repair ? '\n按 repair.issues 的路径修正错误，完整返回当前步骤要求的 JSON。' : '') },
          { role: 'user', content: JSON.stringify(repair ? { ...step.input, repair } : step.input) },
        ],
      })
      const stream = await completionStream(response)
      const updates = {
        onPhase: (phase: ModelPhase) => notify({ type: 'model', phase }),
        onReasoning: (text: string) => notify({ type: 'reasoning', text }),
      }
      const candidate = step.preview
        ? await readDeepSeekDraft(stream, signal, { ...updates, onPreview: (preview) => notify({ type: 'preview', preview }) })
        : await readDeepSeekResult(stream, signal, updates)
      signal.throwIfAborted()
      return step.validate(candidate)
    } catch (cause) {
      signal.throwIfAborted()
      if (!(cause instanceof ModelOutputError)) throw cause
      if (attempt > MAX_REPAIRS) throw new ModelOutputError(cause.issues, attempt)
      issues = cause.issues
      notify({ type: 'retry', retry: attempt, maxRetries: MAX_REPAIRS })
    }
  }
}

export async function requestModuleRevision(
  apiKey: string, roadmap: Roadmap, input: ModuleRevisionInput, signal: AbortSignal,
  onPhase: (phase: ModelPhase) => void, request = fetch,
): Promise<RoadmapModuleContent> {
  const post = deepSeekPost(apiKey, signal, request)
  const feedback = RevisionFeedbackSchema.safeParse(input.feedback)
  const level = roadmap.stages.flatMap(({ levels }) => levels).find(({ id }) => id === input.levelId)
  const module = level?.modules.find(({ id }) => id === input.moduleId)
  if (!feedback.success || !level || !module) throw new GenerationError('bad_request')
  const sources = new Map(roadmap.sources.map((source) => [source.id, source.title]))
  const response = await post('/chat/completions', {
    model: 'deepseek-flash',
    thinking: { type: 'enabled' },
    reasoning_effort: 'low',
    response_format: { type: 'json_object' },
    stream: true,
    max_tokens: 8_000,
    messages: [
      { role: 'system', content: moduleRevisionPrompt() },
      { role: 'user', content: JSON.stringify({
        feedback: feedback.data,
        route: { title: roadmap.title, goal: roadmap.goal },
        level: { title: level.title, outcome: level.outcome, exercise: level.exercise },
        module: { title: module.title, topics: module.topics },
        references: level.resources.map(({ sourceId, use }) => ({ title: sources.get(sourceId), use })),
      }) },
    ],
  })
  const candidate = await readDeepSeekResult(await completionStream(response), signal, { onPhase })
  signal.throwIfAborted()
  const revised = RoadmapModuleContentSchema.safeParse(candidate)
  if (!revised.success) throw new GenerationError('invalid_result')
  return revised.data
}
