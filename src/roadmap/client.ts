import { GenerationEventSchema, type GenerationFailure, type Roadmap } from './schema'

export class RoadmapRequestError extends Error {
  readonly code: GenerationFailure

  constructor(code: GenerationFailure) {
    super(code)
    this.code = code
  }
}

export async function readGenerationStream(body: ReadableStream<Uint8Array>, onPhase: (phase: 'searching' | 'planning') => void): Promise<Roadmap> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let phase: 'waiting' | 'searching' | 'planning' = 'waiting'
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) throw new RoadmapRequestError('unavailable')
      buffer += value
      if (buffer.length > 250_000) throw new RoadmapRequestError('invalid_result')
      let end: number
      while ((end = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, end)
        buffer = buffer.slice(end + 1)
        let raw: unknown
        try { raw = JSON.parse(line) } catch { throw new RoadmapRequestError('invalid_result') }
        const event = GenerationEventSchema.safeParse(raw)
        if (!event.success) throw new RoadmapRequestError('invalid_result')
        if (event.data.type === 'error') throw new RoadmapRequestError(event.data.code)
        if (event.data.type === 'complete' && phase === 'planning') return event.data.roadmap
        if ((event.data.type === 'searching' && phase === 'waiting') || (event.data.type === 'planning' && phase === 'searching')) {
          phase = event.data.type
          onPhase(phase)
        } else {
          throw new RoadmapRequestError('invalid_result')
        }
      }
    }
  } finally {
    void reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}

export async function requestRoadmap(topic: string, signal: AbortSignal, onPhase: (phase: 'searching' | 'planning') => void) {
  const response = await fetch('/api/roadmaps/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, requestId: crypto.randomUUID() }),
    signal,
  })
  if (!response.body || !response.headers.get('Content-Type')?.includes('application/x-ndjson')) throw new RoadmapRequestError('unavailable')
  return readGenerationStream(response.body, onPhase)
}
