import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { randomUUID } from 'node:crypto'
import { request } from 'node:http'
import { describe, expect, it, vi } from 'vitest'
import { exampleRoadmap } from '../src/roadmap/fixtures.ts'
import { readGenerationStream } from '../src/roadmap/client.ts'
import { CREDENTIALS_PATH, type CredentialRequest } from '../src/roadmap/credentials.ts'
import { createRoadmapServer } from './http.ts'
import { createProvider, type ResearchProvider } from './roadmap.ts'
import { GENERATE_PATH } from './settings.ts'

const origin = 'http://127.0.0.1:5173'
const { sources, version: _version, ...draft } = exampleRoadmap
const research = { sources: sources.map((source) => ({ ...source, evidence: '' })) }
const defaultProvider = { search: async () => research, plan: async () => draft }

async function withServer(verify: (endpoint: string) => Promise<void>, provider: ResearchProvider = defaultProvider, options?: Partial<Parameters<typeof createRoadmapServer>[0]>) {
  const server = createRoadmapServer({ provider: () => provider, origins: [origin], ...options })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    await verify(`http://127.0.0.1:${(server.address() as AddressInfo).port}${GENERATE_PATH}`)
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

function post(endpoint: string, topic = '学习网页开发', requestId = randomUUID(), currentOrigin = origin) {
  return fetch(endpoint, { method: 'POST', headers: { origin: currentOrigin, 'content-type': 'application/json' }, body: JSON.stringify({ requestId, topic }) })
}

describe('local generation endpoint', () => {
  it('streams DeepSeek search, planning and completion through the local endpoint', async () => {
    const upstream = vi.fn<typeof fetch>(async (input) => {
      if (input === 'https://api.deepseek.com/v1/tools/search') {
        return Response.json({ results: sources.map(({ title, url }) => ({ title, url, summary: 'Verified study material', snippet: '' })) })
      }
      if (input === 'https://api.deepseek.com/chat/completions') {
        return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(draft) } }] })
      }
      throw new Error('Unexpected URL')
    })
    await withServer(async (endpoint) => {
      const response = await post(endpoint)
      const onPhase = vi.fn()
      await expect(readGenerationStream(response.body!, onPhase)).resolves.toEqual(exampleRoadmap)
      expect(onPhase.mock.calls).toEqual([['searching'], ['planning']])
      expect(upstream.mock.calls.map(([url]) => url)).toEqual([
        'https://api.deepseek.com/v1/tools/search', 'https://api.deepseek.com/chat/completions',
      ])
    }, createProvider('test', upstream))
  })

  it('streams search, planning and a validated result exactly once', async () => {
    const search = vi.fn(defaultProvider.search)
    await withServer(async (endpoint) => {
      const requestId = randomUUID()
      const response = await post(endpoint, '学习网页开发', requestId)
      const onPhase = vi.fn()
      expect(response.headers.get('cache-control')).toBe('no-store')
      await expect(readGenerationStream(response.body!, onPhase)).resolves.toEqual(exampleRoadmap)
      expect(onPhase.mock.calls).toEqual([['searching'], ['planning']])
      const repeated = await post(endpoint, '学习网页开发', requestId)
      await expect(readGenerationStream(repeated.body!, vi.fn())).rejects.toMatchObject({ code: 'busy' })
      expect(search).toHaveBeenCalledOnce()
    }, { ...defaultProvider, search })
  })

  it('does not call the provider for other origins or invalid input', async () => {
    const search = vi.fn(defaultProvider.search)
    await withServer(async (endpoint) => {
      expect((await post(endpoint, '网页开发', randomUUID(), 'https://example.org')).status).toBe(403)
      const response = await post(endpoint, ' '.repeat(5000))
      expect(response.status).toBe(400)
      await expect(readGenerationStream(response.body!, vi.fn())).rejects.toMatchObject({ code: 'bad_request' })
      expect(search).not.toHaveBeenCalled()
    }, { ...defaultProvider, search })
  })

  it('sends a timeout instead of a partial result', async () => {
    const search = (_topic: string, signal: AbortSignal) => new Promise<typeof research>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
    await withServer(async (endpoint) => {
      const response = await post(endpoint)
      await expect(readGenerationStream(response.body!, vi.fn())).rejects.toMatchObject({ code: 'timeout' })
    }, { ...defaultProvider, search }, { timeout: 50 })
  })
})

function credentialPost(endpoint: string, input: CredentialRequest, headers: Record<string, string> = {}) {
  return fetch(new URL(CREDENTIALS_PATH, endpoint), {
    method: 'POST', headers: { origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(input),
  })
}

describe('local DeepSeek credentials', () => {
  it('uses the latest session key for new tasks and falls back to the environment key after clearing', async () => {
    const provider = vi.fn((_key: string | undefined) => defaultProvider)
    await withServer(async (endpoint) => {
      const status = await credentialPost(endpoint, { action: 'status' })
      expect(await status.json()).toEqual({ source: 'environment' })
      expect(await (await credentialPost(endpoint, { action: 'set', key: 'sk-fixture' })).json()).toEqual({ source: 'session' })
      expect(await (await credentialPost(endpoint, { action: 'status' })).json()).toEqual({ source: 'session' })
      expect(provider).not.toHaveBeenCalled()
      const generated = await post(endpoint)
      await expect(readGenerationStream(generated.body!, vi.fn())).resolves.toEqual(exampleRoadmap)
      expect(provider).toHaveBeenLastCalledWith('sk-fixture')
      const cleared = await credentialPost(endpoint, { action: 'clear' })
      expect(await cleared.json()).toEqual({ source: 'environment' })
      expect(provider).toHaveBeenCalledOnce()
      const next = await post(endpoint)
      await expect(readGenerationStream(next.body!, vi.fn())).resolves.toEqual(exampleRoadmap)
      expect(provider).toHaveBeenLastCalledWith('sk-environment')
    }, defaultProvider, { provider, environmentKey: 'sk-environment' })
  })

  it('does not persist or return the key, and does not accept cross-origin or invalid updates', async () => {
    const set = { action: 'set', key: 'sk-fixture' } as const
    await withServer(async (endpoint) => {
      expect((await credentialPost(endpoint, set, { origin: 'https://example.org' })).status).toBe(403)
      const wrongHostStatus = await new Promise<number | undefined>((resolve, reject) => {
        const req = request(new URL(CREDENTIALS_PATH, endpoint), { method: 'POST', headers: { host: 'example.org', origin } }, (res) => {
          res.resume()
          resolve(res.statusCode)
        })
        req.once('error', reject).end()
      })
      expect(wrongHostStatus).toBe(403)
      expect((await credentialPost(endpoint, set, { 'content-type': 'text/plain' })).status).toBe(400)
      expect((await credentialPost(endpoint, { action: 'set', key: 'bad key' })).status).toBe(400)
      expect(await (await credentialPost(endpoint, { action: 'status' })).json()).toEqual({ source: 'none' })
      const saved = await credentialPost(endpoint, set)
      expect(saved.headers.get('cache-control')).toBe('no-store')
      expect(await saved.text()).toBe('{"source":"session"}')
    })
    await withServer(async (endpoint) => {
      expect(await (await credentialPost(endpoint, { action: 'status' })).json()).toEqual({ source: 'none' })
      const response = await post(endpoint)
      await expect(readGenerationStream(response.body!, vi.fn())).rejects.toMatchObject({ code: 'unconfigured' })
    }, defaultProvider, { provider: (key) => createProvider(key, vi.fn()) })
  })
})
