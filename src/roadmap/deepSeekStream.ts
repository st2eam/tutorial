import { JSONParser } from '@streamparser/json'
import { z } from 'zod'
import { GenerationError, MAX_LEVELS, MAX_LEVELS_PER_STAGE, MAX_STAGES, RoadmapDraftLevelSchema, RoadmapDraftSchema, type RoadmapDraftLevel } from './schema'
import { ModelOutputError } from './roadmapDiagnostics'

const FRAME_LIMIT = 256_000
const ANSWER_LIMIT = 128_000
const chunkSchema = z.object({ choices: z.array(z.object({
  index: z.literal(0),
  delta: z.object({ content: z.string().nullish(), reasoning_content: z.string().nullish() }),
  finish_reason: z.string().nullable(),
})).max(1) })
const refusal = z.strictObject({ refusal: z.literal(true) })

export const previewFields = ['title', 'outcome', 'exercise', 'success'] as const
type LevelSummary = Pick<RoadmapDraftLevel, typeof previewFields[number]>
export type LevelPreview = { kind: 'level'; stage: number; level: number } & (
  | { complete: false; fields: Partial<LevelSummary> }
  | { complete: true; fields: LevelSummary }
)
export type RoadmapPreview =
  | { kind: 'title' | 'goal'; text: string }
  | { kind: 'stage'; stage: number; text: string }
  | LevelPreview

function summarizeLevel({ title, outcome, exercise, success }: RoadmapDraftLevel): LevelSummary {
  return { title, outcome, exercise, success }
}

export function previewKey(item: RoadmapPreview): string {
  if (item.kind === 'level') return `level-${item.stage}-${item.level}`
  if (item.kind === 'stage') return `stage-${item.stage}`
  return item.kind
}

const stageSchema = RoadmapDraftSchema.shape.stages.element

function previews(onPreview: (preview: RoadmapPreview) => void) {
  const levelPath = '$.stages.*.levels.*'
  const parser = new JSONParser({
    paths: ['$.title', '$.goal', '$.stages.*.title', levelPath, ...previewFields.map((field) => `${levelPath}.${field}`)],
    keepStack: false,
    emitPartialTokens: true,
    emitPartialValues: true,
  })
  const labels = new Map<string, string>()
  const levels = new Map<string, LevelPreview>()
  let failed = false
  let trailingSurrogate = ''
  parser.onError = () => { failed = true }

  function label(update: Exclude<RoadmapPreview, LevelPreview>, maxLength: number | null) {
    const key = previewKey(update)
    if (!update.text || (maxLength !== null && update.text.length > maxLength) || labels.get(key) === update.text) return
    labels.set(key, update.text)
    onPreview(update)
  }

  parser.onValue = ({ key, stack, value, partial }) => {
    const text = typeof value === 'string' ? value.trim() : ''
    if (stack.length === 1 && (key === 'title' || key === 'goal')) {
      label({ kind: key, text }, RoadmapDraftSchema.shape[key].maxLength)
      return
    }
    const stage = stack[2]?.key
    if (typeof stage !== 'number' || stage < 0 || stage >= MAX_STAGES) return
    if (stack.length === 3 && key === 'title') {
      label({ kind: 'stage', stage, text }, stageSchema.shape.title.maxLength)
      return
    }
    const level = stack.length === 4 ? key : stack[4]?.key
    if (typeof level !== 'number' || level < 0 || level >= MAX_LEVELS_PER_STAGE) return

    const position = { kind: 'level' as const, stage, level }
    const path = previewKey({ ...position, complete: false, fields: {} })
    const current = levels.get(path)
    if (current?.complete || (!current && levels.size >= MAX_LEVELS)) return
    let update: LevelPreview
    if (stack.length === 4 && !partial) {
      const parsed = RoadmapDraftLevelSchema.safeParse(value)
      if (!parsed.success) return
      update = { ...position, complete: true, fields: summarizeLevel(parsed.data) }
    } else {
      const field = previewFields.find((field) => field === key)
      if (stack.length !== 5 || !field || !text || text === current?.fields[field]) return
      const maxLength = RoadmapDraftLevelSchema.shape[field].maxLength
      if (maxLength !== null && text.length > maxLength) return
      update = { ...position, complete: false, fields: { ...current?.fields, [field]: text } }
    }
    levels.set(path, update)
    onPreview(update)
  }
  return (fragment: string) => {
    if (failed || parser.isEnded) return
    // The tokenizer encodes each write separately. Keep a split surrogate pair together.
    const text = trailingSurrogate + fragment
    trailingSurrogate = /[\uD800-\uDBFF]$/.test(text) ? text.slice(-1) : ''
    parser.write(trailingSurrogate ? text.slice(0, -1) : text)
  }
}

async function* sse(body: ReadableStream<Uint8Array>, signal: AbortSignal) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  const abort = () => { void reader.cancel().catch(() => undefined) }
  signal.addEventListener('abort', abort, { once: true })
  const ending = /\r\n|[\r\n]/g
  let buffer = ''
  let frame = ''
  try {
    while (true) {
      signal.throwIfAborted()
      const { value, done } = await reader.read()
      signal.throwIfAborted()
      if (done && !buffer.endsWith('\r')) break
      if (value) buffer += value
      let start = 0
      ending.lastIndex = 0
      for (let match = ending.exec(buffer); match; match = ending.exec(buffer)) {
        // Retain a trailing CR until the following chunk can disambiguate CRLF.
        if (!done && match[0] === '\r' && ending.lastIndex === buffer.length) break
        if (match.index - start > FRAME_LIMIT) throw new GenerationError('invalid_result')
        const line = buffer.slice(start, match.index)
        start = ending.lastIndex
        if (!line) {
          const data = frame.slice(0, -1)
          frame = ''
          if (data.trim()) yield data
        } else if (line === 'data' || line.startsWith('data:')) {
          frame += line.slice(5).replace(/^ /, '') + '\n'
          if (frame.length > FRAME_LIMIT) throw new GenerationError('invalid_result')
        }
      }
      buffer = buffer.slice(start)
      if (buffer.length > FRAME_LIMIT) throw new GenerationError('invalid_result')
    }
  } finally {
    signal.removeEventListener('abort', abort)
    abort()
    reader.releaseLock()
  }
}

export type ModelPhase = 'thinking' | 'writing'

type StreamUpdates = {
  onContent?: (content: string) => void
  onPhase?: (phase: ModelPhase) => void
  onReasoning?: (text: string) => void
}

export function readDeepSeekDraft(body: ReadableStream<Uint8Array>, signal: AbortSignal, {
  onPreview, ...updates
}: Omit<StreamUpdates, 'onContent'> & { onPreview: (preview: RoadmapPreview) => void }) {
  return readDeepSeekResult(body, signal, { ...updates, onContent: previews(onPreview) })
}

export async function readDeepSeekResult(body: ReadableStream<Uint8Array>, signal: AbortSignal, {
  onContent, onPhase, onReasoning,
}: StreamUpdates = {}): Promise<unknown> {
  let answer = ''
  let stopped = false
  let phase: ModelPhase | undefined
  for await (const data of sse(body, signal)) {
    if (data.trim() === '[DONE]') {
      if (!stopped) throw new GenerationError('unavailable')
      if (!answer.trim()) throw new ModelOutputError([{ path: [], message: '模型没有输出路线。请返回完整的 JSON 对象。' }])
      let result: unknown
      try { result = JSON.parse(answer) } catch {
        throw new ModelOutputError([{ path: [], message: '输出不是合法 JSON。请返回一个完整的 JSON 对象，不带 Markdown 或额外文字。' }])
      }
      if (refusal.safeParse(result).success) throw new GenerationError('refusal')
      return result
    }
    let value: unknown
    try { value = JSON.parse(data) } catch { throw new GenerationError('invalid_result') }
    const chunk = chunkSchema.safeParse(value)
    if (!chunk.success) throw new GenerationError('invalid_result')
    const choice = chunk.data.choices[0]
    if (!choice) continue
    if (stopped) throw new GenerationError('invalid_result')
    const { delta: { content, reasoning_content: reasoning }, finish_reason: finish } = choice
    if (finish === 'content_filter') throw new GenerationError('refusal')
    if (finish === 'aborted' || finish === 'insufficient_system_resource') throw new GenerationError('unavailable')
    if (finish === 'length') throw new ModelOutputError([{ path: [], message: '模型输出达到长度上限，路线没有写完。请缩短正文或减少非必要的等级，在限制内返回完整 JSON。' }])
    if (finish !== null && finish !== 'stop') throw new GenerationError('invalid_result')
    if (reasoning?.trim() && phase === undefined) {
      phase = 'thinking'
      onPhase?.(phase)
    }
    if (reasoning) onReasoning?.(reasoning)
    if (content?.trim() && phase !== 'writing') {
      phase = 'writing'
      onPhase?.(phase)
    }
    if (content) {
      answer += content
      if (answer.length > ANSWER_LIMIT) throw new ModelOutputError([{ path: [], message: '路线文字超出可接收的长度。请缩短各字段，返回完整而精简的 JSON。' }])
      onContent?.(content)
    }
    stopped = finish === 'stop'
  }
  throw new GenerationError('unavailable')
}
