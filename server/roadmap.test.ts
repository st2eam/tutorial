import { describe, expect, it, vi } from 'vitest'
import { exampleRoadmap } from '../src/roadmap/fixtures.ts'
import { createProvider, generateRoadmap, GenerationError, type ResearchProvider } from './roadmap.ts'

const { sources, version: _version, ...draft } = exampleRoadmap
const research = { sources: sources.map((source) => ({ ...source, evidence: 'Relevant learning material' })) }
const signal = () => new AbortController().signal
const results = sources.map(({ title, url }) => ({ title, url, summary: 'Relevant learning material', snippet: 'Short snippet' }))

function reply(content: string | null, finish = 'stop') {
  return Response.json({ choices: [{ finish_reason: finish, message: { role: 'assistant', content, reasoning_content: 'Not part of the result' } }] })
}

function intercept(...responses: Response[]) {
  return vi.fn<typeof fetch>(async () => {
    const response = responses.shift()
    if (!response) throw new Error('Unexpected API call')
    return response
  })
}

function requestAt(request: ReturnType<typeof intercept>, index: number) {
  const [url, init] = request.mock.calls[index]
  return { url, init, json: JSON.parse(String(init?.body)) }
}

describe('DeepSeek provider', () => {
  it('searches before planning and sends the Skill and verified search results to a thinking-mode completion', async () => {
    const fetchMock = intercept(Response.json({ results }), reply(JSON.stringify(draft)))
    const requestSignal = signal()
    const onPlanning = vi.fn(() => expect(fetchMock).toHaveBeenCalledOnce())
    const result = await generateRoadmap(createProvider('test', fetchMock), '前端', requestSignal, onPlanning)

    expect(result).toEqual(exampleRoadmap)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(onPlanning).toHaveBeenCalledOnce()
    const search = requestAt(fetchMock, 0)
    const plan = requestAt(fetchMock, 1)
    expect(search.url).toBe('https://api.deepseek.com/v1/tools/search')
    expect(search.json).toEqual({ query: '前端', count: 12, need_content: false })
    expect(plan.url).toBe('https://api.deepseek.com/chat/completions')
    expect(plan.json).toMatchObject({
      model: 'deepseek-flash', thinking: { type: 'enabled' }, reasoning_effort: 'high',
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: expect.stringContaining('# 学习路线编排') }, { role: 'user' }],
    })
    expect(plan.json).not.toHaveProperty('tools')
    expect(plan.json.messages[0].content).toContain('路线文案校对（Humanizer-zh）')
    expect(JSON.parse(plan.json.messages[1].content)).toEqual({ topic: '前端', research })
    for (const { init } of [search, plan]) {
      expect(init).toMatchObject({ method: 'POST', headers: { Authorization: 'Bearer test', 'Content-Type': 'application/json' }, redirect: 'error' })
      expect(init?.signal).toBe(requestSignal)
    }
  })

  it('keeps only unique and usable URLs from search and bounds Unicode queries', async () => {
    const [result] = results
    const fetchMock = intercept(Response.json({ results: [
      null, { ...result, url: 'http://127.0.0.1/guide' }, { ...result, url: 'https://no-evidence.example', summary: '', snippet: '' },
      { ...result, summary: ' ' }, { ...result, url: ` ${result.url} ` },
    ] }))
    await expect(createProvider('test', fetchMock).search('🎸'.repeat(129), signal())).resolves.toEqual({
      sources: [{ ...sources[0], evidence: result.snippet }],
    })
    expect(requestAt(fetchMock, 0).json.query).toBe('🎸'.repeat(128))
  })

  it.each([{}, { results: [] }, { results: [{ url: 'javascript:abc' }] }])('does not start planning for unusable search results (%j)', async (payload) => {
    const fetchMock = intercept(Response.json(payload))
    const onPlanning = vi.fn()
    await expect(generateRoadmap(createProvider('test', fetchMock), '前端', signal(), onPlanning)).rejects.toMatchObject({ code: 'search' })
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(onPlanning).not.toHaveBeenCalled()
  })

  it('reports missing or invalid credentials without exposing API error text', async () => {
    const fetchMock = intercept(new Response('private upstream error', { status: 401 }))
    expect(() => createProvider(' ', fetchMock)).toThrowError(GenerationError)
    expect(fetchMock).not.toHaveBeenCalled()
    await expect(createProvider('invalid', fetchMock).search('前端', signal())).rejects.toMatchObject({ code: 'unconfigured', message: 'unconfigured' })
  })

  it.each([
    [null, 'content_filter', 'refusal'],
    ['{"refusal":true}', 'stop', 'refusal'],
    ['{"title":', 'length', 'invalid_result'],
    ['{"title":', 'stop', 'invalid_result'],
    ['  ', 'stop', 'invalid_result'],
    [null, 'insufficient_system_resource', 'unavailable'],
  ] as const)('rejects unusable model output (content: %j, finish: %s)', async (content, finish, code) => {
    const provider = createProvider('test', intercept(Response.json({ results }), reply(content, finish)))
    await expect(generateRoadmap(provider, '前端', signal(), vi.fn())).rejects.toMatchObject({ code })
  })
})

describe('roadmap generation', () => {
  it('does not compile without successful search and emits planning only after evidence', async () => {
    const compile = vi.fn(async () => draft)
    const afterSearch = vi.fn()
    const provider: ResearchProvider = { search: async () => ({ sources: [] }), plan: compile }
    await expect(generateRoadmap(provider, '前端', signal(), afterSearch)).rejects.toMatchObject({ code: 'search' })
    expect(compile).not.toHaveBeenCalled()
    expect(afterSearch).not.toHaveBeenCalled()
    provider.search = async () => research
    await expect(generateRoadmap(provider, '前端', signal(), afterSearch)).resolves.toEqual(exampleRoadmap)
    expect(afterSearch).toHaveBeenCalledOnce()
    expect(compile).toHaveBeenCalledOnce()
  })

  it('rejects unsupported source IDs', async () => {
    const provider: ResearchProvider = { search: async () => ({ sources: [research.sources[0]] }), plan: async () => draft }
    await expect(generateRoadmap(provider, '前端', signal(), vi.fn())).rejects.toMatchObject({ code: 'invalid_result' })
  })

  it('does not proceed when search is canceled', async () => {
    const controller = new AbortController()
    const plan = vi.fn(async () => draft)
    const provider = { search: async () => { controller.abort(); return research }, plan }
    await expect(generateRoadmap(provider, '前端', controller.signal, vi.fn())).rejects.toMatchObject({ name: 'AbortError' })
    expect(plan).not.toHaveBeenCalled()
  })
})
