import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { z } from 'zod'
import { CREDENTIALS_PATH, CredentialRequestSchema, DeepSeekKeySchema, type CredentialStatus } from '../src/roadmap/credentials.ts'
import { TopicSchema, type GenerationEvent } from '../src/roadmap/schema.ts'
import { GenerationError, generateRoadmap, type ResearchProvider } from './roadmap.ts'
import { GENERATE_PATH } from './settings.ts'

const requestSchema = z.strictObject({ topic: TopicSchema, requestId: z.uuid() })
const LIMIT = 4096
const DEDUP_MS = 5 * 60_000

function send(res: ServerResponse, event: GenerationEvent) {
  if (!res.destroyed && !res.writableEnded) res.write(`${JSON.stringify(event)}\n`)
}

async function readInput<T>(req: IncomingMessage, schema: z.ZodType<T>): Promise<T> {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) throw new GenerationError('bad_request')
  if (Number(req.headers['content-length']) > LIMIT) throw new GenerationError('bad_request')
  let received = 0
  const chunks: Buffer[] = []
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    received += chunk.length
    if (received > LIMIT) throw new GenerationError('bad_request')
    chunks.push(chunk)
  }
  try {
    return schema.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')))
  } catch {
    throw new GenerationError('bad_request')
  }
}

type Options = {
  provider: (key: string | undefined) => ResearchProvider
  origins: readonly string[]
  environmentKey?: string
  timeout?: number
}

export function createRoadmapServer({ provider, origins, environmentKey, timeout = 150_000 }: Options) {
  const defaultKey = DeepSeekKeySchema.safeParse(environmentKey).data
  let sessionKey: string | undefined
  let active = false
  const requests = new Map<string, number>()
  return createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (req, res) => {
    if (req.method !== 'POST' || (req.url !== GENERATE_PATH && req.url !== CREDENTIALS_PATH)) return void res.writeHead(404).end()
    if (req.headers.host !== `127.0.0.1:${req.socket.localPort}` || !origins.some((origin) => origin === req.headers.origin)) {
      return void res.writeHead(403).end()
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (req.url === CREDENTIALS_PATH) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      req.setTimeout(5_000, () => req.destroy())
      try {
        const input = await readInput(req, CredentialRequestSchema)
        if (res.destroyed) return
        if (input.action === 'set') sessionKey = input.key
        if (input.action === 'clear') sessionKey = undefined
        const status: CredentialStatus = { source: sessionKey ? 'session' : defaultKey ? 'environment' : 'none' }
        res.end(JSON.stringify(status))
      } catch {
        if (!req.complete) req.resume()
        res.writeHead(400).end('{"error":"bad_request"}')
      } finally {
        req.setTimeout(0)
      }
      return
    }
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
    if (active) {
      res.statusCode = 429
      send(res, { type: 'error', code: 'busy' })
      return void res.end()
    }
    active = true
    const canceled = new AbortController()
    const deadline = AbortSignal.timeout(timeout)
    const signal = AbortSignal.any([canceled.signal, deadline])
    res.once('close', () => canceled.abort())
    // A client that does not finish uploading cannot hold the only generation slot.
    req.setTimeout(5_000, () => req.destroy())
    try {
      const input = await readInput(req, requestSchema)
      req.setTimeout(0)
      signal.throwIfAborted()
      const now = Date.now()
      for (const [id, expires] of requests) if (expires < now) requests.delete(id)
      if (requests.has(input.requestId) || requests.size >= 100) throw new GenerationError('busy')
      requests.set(input.requestId, now + DEDUP_MS)
      const upstream = provider(sessionKey ?? defaultKey)
      send(res, { type: 'searching' })
      const roadmap = await generateRoadmap(upstream, input.topic, signal, () => send(res, { type: 'planning' }))
      send(res, { type: 'complete', roadmap })
    } catch (error) {
      if (!canceled.signal.aborted) {
        const code = deadline.aborted ? 'timeout' : error instanceof GenerationError ? error.code : 'unavailable'
        if (!res.headersSent && code === 'bad_request') res.statusCode = 400
        send(res, { type: 'error', code })
      }
      if (!req.complete) req.resume()
    } finally {
      active = false
      res.end()
    }
  })
}
