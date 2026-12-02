import { JSONParser } from '@streamparser/json'
import { z } from 'zod'
import { GenerationError, RoadmapDraftSchema, RoadmapNodeSchema, type RoadmapNode } from './schema'

const FRAME_LIMIT = 256_000
const ANSWER_LIMIT = 128_000
const chunkSchema = z.object({ choices: z.array(z.object({
  index: z.literal(0),
  delta: z.object({ content: z.string().nullish() }),
  finish_reason: z.string().nullable(),
})).max(1) })
const refusal = z.strictObject({ refusal: z.literal(true) })

export const previewFields = ['title', 'outcome', 'exercise', 'success'] as const
export type NodeSummary = Pick<RoadmapNode, typeof previewFields[number]>
export type NodePreview = { kind: 'node'; stage: number; node: number } & (
  | { complete: false; fields: Partial<NodeSummary> }
  | { complete: true; fields: NodeSummary }
)
export type RoadmapPreview =
  | { kind: 'title' | 'goal'; text: string }
  | { kind: 'stage'; stage: number; text: string }
  | NodePreview

export function summarizeNode({ title, outcome, exercise, success }: RoadmapNode): NodeSummary {
  return { title, outcome, exercise, success }
}

export function previewKey(item: RoadmapPreview): string {
  if (item.kind === 'node') return `node-${item.stage}-${item.node}`
  if (item.kind === 'stage') return `stage-${item.stage}`
  return item.kind
}

const stageSchema = RoadmapDraftSchema.shape.stages.element

function previews(onPreview: (preview: RoadmapPreview) => void) {
  const nodePath = '$.stages.*.nodes.*'
  const parser = new JSONParser({
    paths: ['$.title', '$.goal', '$.stages.*.title', nodePath, ...previewFields.map((field) => `${nodePath}.${field}`)],
    keepStack: false,
    emitPartialTokens: true,
    emitPartialValues: true,
  })
  const labels = new Map<string, string>()
  const nodes = new Map<string, NodePreview>()
  let failed = false
  let trailingSurrogate = ''
  parser.onError = () => { failed = true }

  function label(update: Exclude<RoadmapPreview, NodePreview>, maxLength: number | null) {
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
    if (typeof stage !== 'number' || stage < 0 || stage >= 6) return
    if (stack.length === 3 && key === 'title') {
      label({ kind: 'stage', stage, text }, stageSchema.shape.title.maxLength)
      return
    }
    const node = stack.length === 4 ? key : stack[4]?.key
    if (typeof node !== 'number' || node < 0 || node >= 6) return

    const position = { kind: 'node' as const, stage, node }
    const path = previewKey({ ...position, complete: false, fields: {} })
    const current = nodes.get(path)
    if (current?.complete || (!current && nodes.size >= 24)) return
    let update: NodePreview
    if (stack.length === 4 && !partial) {
      const parsed = RoadmapNodeSchema.safeParse(value)
      if (!parsed.success) return
      update = { ...position, complete: true, fields: summarizeNode(parsed.data) }
    } else {
      const field = previewFields.find((field) => field === key)
      if (stack.length !== 5 || !field || !text || text === current?.fields[field]) return
      const maxLength = RoadmapNodeSchema.shape[field].maxLength
      if (maxLength !== null && text.length > maxLength) return
      update = { ...position, complete: false, fields: { ...current?.fields, [field]: text } }
    }
    nodes.set(path, update)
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

export async function readDeepSeekDraft(body: ReadableStream<Uint8Array>, signal: AbortSignal, onPreview: (preview: RoadmapPreview) => void): Promise<unknown> {
  const preview = previews(onPreview)
  let answer = ''
  let stopped = false
  for await (const data of sse(body, signal)) {
    if (data.trim() === '[DONE]') {
      if (!stopped) throw new GenerationError('unavailable')
      let result: unknown
      try { result = JSON.parse(answer) } catch { throw new GenerationError('invalid_result') }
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
    const { delta: { content }, finish_reason: finish } = choice
    if (finish === 'content_filter') throw new GenerationError('refusal')
    if (finish === 'aborted' || finish === 'insufficient_system_resource') throw new GenerationError('unavailable')
    if (finish !== null && finish !== 'stop') throw new GenerationError('invalid_result')
    if (content) {
      answer += content
      if (answer.length > ANSWER_LIMIT) throw new GenerationError('invalid_result')
      preview(content)
    }
    stopped = finish === 'stop'
  }
  throw new GenerationError('unavailable')
}
