import { z } from 'zod'
import skill from '../../.agents/skills/learning-roadmap/SKILL.md?raw'
import { DeepSeekKeySchema } from './credentials'
import { readDeepSeekDraft, readDeepSeekResult, type ModelPhase, type RoadmapPreview } from './deepSeekStream'
import { moduleRevisionPrompt, roadmapSystemPrompt } from './generationPrompt'
import { describeModelIssues, ModelOutputError, type ModelValidationIssue } from './roadmapDiagnostics'
import {
  GenerationError, RevisionFeedbackSchema, RoadmapModuleContentSchema, TopicSchema, trustedWebUrl, validateRoadmapCandidate,
  type Roadmap, type RoadmapModuleContent, type RoadmapSource,
} from './schema'

const DEEPSEEK_URL = 'https://api.deepseek.com'
const RESULT_LIMIT = 12
const MAX_REPAIRS = 2
const repairInstruction = '如果输入包含 repair，它是网站对上一轮输出的校验结果。根据 issues 中的路径和错误要求修正，在同一学习目标和检索资料下重新输出一条完整路线，不能只输出补丁。继续遵守安全规则、字段限制和资料引用约束。'
const searchResponse = z.object({ results: z.array(z.unknown()) })
const searchResult = z.object({ title: z.string(), url: z.string(), summary: z.string(), snippet: z.string() })

type SearchSource = RoadmapSource & { evidence: string }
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
  if (!sources.length) throw new GenerationError('search')
  return sources
}

function deepSeekPost(apiKey: string, signal: AbortSignal, request: typeof fetch) {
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

export async function requestRoadmap(apiKey: string, topic: string, signal: AbortSignal, onUpdate: (update: GenerationUpdate) => void, request = fetch): Promise<Roadmap> {
  const post = deepSeekPost(apiKey, signal, request)
  const target = TopicSchema.safeParse(topic)
  if (!target.success) throw new GenerationError('bad_request')

  // Search accepts at most 128 Unicode code points; planning keeps the full goal.
  const query = Array.from(target.data.replace(/\s+/gu, ' ')).slice(0, 128).join('').trimEnd()
  const parameters = { query, count: RESULT_LIMIT, need_content: false }
  signal.throwIfAborted()
  onUpdate({ type: 'searching', search: { parameters } })
  const search = await post('/v1/tools/search', parameters)
  let results: unknown
  try { results = await search.json() } catch {
    signal.throwIfAborted()
    throw new GenerationError('search')
  }
  signal.throwIfAborted()
  const sources = extractSources(results)
  onUpdate({ type: 'planning', search: { parameters, sources } })

  const prompt = roadmapSystemPrompt(skill)
  const input = { topic: target.data, research: { sources } }
  let issues: ModelValidationIssue[] | undefined
  for (let attempt = 1; ; attempt++) {
    const repair = issues && { previousAttempt: attempt - 1, issues }
    try {
      const response = await post('/chat/completions', {
        model: 'deepseek-flash',
        thinking: { type: 'enabled' },
        reasoning_effort: 'high',
        response_format: { type: 'json_object' },
        stream: true,
        max_tokens: 16_000,
        messages: [
          { role: 'system', content: repair ? `${prompt}\n\n${repairInstruction}` : prompt },
          { role: 'user', content: JSON.stringify(repair ? { ...input, repair } : input) },
        ],
      })
      const candidate = await readDeepSeekDraft(await completionStream(response), signal, {
        onPreview: (preview) => onUpdate({ type: 'preview', preview }),
        onPhase: (phase) => onUpdate({ type: 'model', phase }),
        onReasoning: (text) => onUpdate({ type: 'reasoning', text }),
      })
      signal.throwIfAborted()
      const result = validateRoadmapCandidate(candidate, sources)
      if (result.success) return result.data
      throw new ModelOutputError(describeModelIssues(result.error.issues))
    } catch (cause) {
      signal.throwIfAborted()
      if (!(cause instanceof ModelOutputError)) throw cause
      if (attempt > MAX_REPAIRS) throw new ModelOutputError(cause.issues, attempt)
      issues = cause.issues
      onUpdate({ type: 'retry', retry: attempt, maxRetries: MAX_REPAIRS })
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
