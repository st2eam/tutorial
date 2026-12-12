import { describe, expect, it, vi } from 'vitest'
import { requestModuleRevision } from './client'
import { requestBaseline } from '../../scripts/roadmapBaseline'
import { exampleRoadmap } from './fixtures'
import { GenerationError } from './schema'

const { sources, version: _version, ...draft } = exampleRoadmap
const results = sources.map(({ title, url }) => ({ title, url, summary: 'Relevant material', snippet: 'Snippet' }))
const signal = () => new AbortController().signal
const encoder = new TextEncoder()
const end = 'data: [DONE]\r\n\r\n'
const frame = (delta: object, finish: string | null = null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\r\n\r\n`
const completion = (value = draft) => frame({ content: JSON.stringify(value) }) + frame({}, 'stop') + end

function sse(data: BodyInit) {
  return new Response(data, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } })
}

function intercept(...responses: Response[]) {
  return vi.fn<typeof fetch>(async () => {
    const response = responses.shift()
    if (!response) throw new Error('Unexpected API call')
    return response
  })
}

function teardown() {
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const cancel = vi.fn()
  const body = new ReadableStream<Uint8Array>({ start: (value) => { controller = value }, cancel })
  return { body, cancel, push: (value: string) => controller.enqueue(encoder.encode(value)), close: () => { if (cancel.mock.calls.length === 0) controller.close() } }
}

describe('browser DeepSeek generation', () => {
  it('shows real fields before the answer finishes and sends the key only to the two fixed HTTPS endpoints', async () => {
    const upstream = teardown()
    const fetchMock = intercept(Response.json({ results }), sse(upstream.body))
    const onUpdate = vi.fn()
    const resolved = vi.fn()
    const requestSignal = signal()
    const result = requestBaseline('sk-test', '学前端', requestSignal, onUpdate, fetchMock).then((value) => { resolved(); return value })
    const answer = JSON.stringify(draft)
    const { title, outcome, exercise, success } = draft.stages[0].levels[0]
    const partialOutcome = outcome.slice(0, 6)
    const cut = answer.indexOf(outcome) + partialOutcome.length
    const levelEnd = answer.indexOf(JSON.stringify(draft.stages[0].levels[0])) + JSON.stringify(draft.stages[0].levels[0]).length
    const position = { kind: 'level', stage: 0, level: 0 }
    const summary = { type: 'preview', preview: { ...position, complete: true, fields: { title, outcome, exercise, success } } }
    try {
      upstream.push(': keep-alive\r\n\r\n' + frame({ reasoning_content: 'PRIVATE-THOUGHT' }) + frame({ reasoning_content: 'MORE-THOUGHT' }) + frame({ content: answer.slice(0, cut) }))
      await vi.waitFor(() => expect(onUpdate).toHaveBeenCalledWith({ type: 'preview', preview: { ...position, complete: false, fields: { title, outcome: partialOutcome } } }))
      expect(onUpdate).toHaveBeenCalledWith({ type: 'preview', preview: { kind: 'title', text: draft.title } })
      expect(onUpdate).not.toHaveBeenCalledWith(summary)
      expect(resolved).not.toHaveBeenCalled()
      const parameters = { query: '学前端', count: 12, need_content: false }
      expect(onUpdate.mock.calls.slice(0, 2)).toEqual([
        [{ type: 'searching', search: { parameters } }],
        [{ type: 'planning', search: { parameters, sources: sources.map((source) => ({ ...source, evidence: 'Relevant material' })) } }],
      ])

      const detail = draft.stages[0].levels[0].modules[0].topics[0].detail
      const detailCut = answer.indexOf(detail) + Math.floor(detail.length / 2)
      upstream.push(frame({ content: answer.slice(cut, detailCut) }))
      upstream.push(frame({ content: answer.slice(detailCut, levelEnd - 1) }))
      await vi.waitFor(() => expect(onUpdate).toHaveBeenCalledWith({ type: 'preview', preview: { ...position, complete: false, fields: { title, outcome, exercise, success } } }))
      expect(onUpdate).not.toHaveBeenCalledWith(summary)
      upstream.push(frame({ content: answer.slice(levelEnd - 1, levelEnd) }))
      await vi.waitFor(() => expect(onUpdate).toHaveBeenCalledWith(summary))
      expect(resolved).not.toHaveBeenCalled()

      upstream.push(frame({ content: answer.slice(levelEnd) }) + frame({}, 'stop') + end)
      await expect(result).resolves.toEqual(exampleRoadmap)
    } finally {
      upstream.close()
      await result.catch(() => undefined)
    }
    expect(onUpdate).toHaveBeenCalledWith({ type: 'preview', preview: { kind: 'stage', stage: 0, text: draft.stages[0].title } })
    expect(onUpdate.mock.calls.filter(([update]) => update.type === 'preview' && update.preview.kind === 'level' && update.preview.complete)).toHaveLength(5)
    expect(onUpdate.mock.calls.map(([update]) => update).filter(({ type }) => type === 'reasoning')).toEqual([
      { type: 'reasoning', text: 'PRIVATE-THOUGHT' },
      { type: 'reasoning', text: 'MORE-THOUGHT' },
    ])
    expect(JSON.stringify(onUpdate.mock.calls.filter(([update]) => update.type === 'preview'))).not.toContain('PRIVATE-THOUGHT')
    expect(onUpdate.mock.calls.map(([update]) => update).filter(({ type }) => type === 'model')).toEqual([
      { type: 'model', phase: 'thinking' },
      { type: 'model', phase: 'writing' },
    ])
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['https://api.deepseek.com/v1/tools/search', 'https://api.deepseek.com/chat/completions'])
    for (const [, init] of fetchMock.mock.calls) {
      expect(init).toMatchObject({ headers: { Authorization: 'Bearer sk-test', 'Content-Type': 'application/json' }, method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store' })
      expect(init?.signal).toBe(requestSignal)
      expect(init?.body).not.toContain('sk-test')
    }
    const plan = JSON.parse(String(fetchMock.mock.calls[1][1]?.body))
    expect(plan).toMatchObject({ model: 'deepseek-flash', stream: true, thinking: { type: 'enabled' }, reasoning_effort: 'high', response_format: { type: 'json_object' } })
    expect(plan.messages[0].content).toContain('# 学习路线编排')
    expect(plan.messages[0].content).toContain('路线文案校对（Humanizer-zh）')
    expect(JSON.parse(plan.messages[1].content)).toMatchObject({ topic: '学前端', research: { sources } })
  })

  it('handles Unicode byte boundaries, multi-line data and blank frames', async () => {
    const text = ': ping\r\n\r\ndata:\r\n\r\n' + completion().replace('data: {"choices":', 'data: {\r\ndata: "choices":')
    const bytes = encoder.encode(text)
    let offset = 0
    const stream = new ReadableStream<Uint8Array>({ pull(controller) {
      if (offset >= bytes.length) controller.close()
      else controller.enqueue(bytes.subarray(offset, ++offset))
    } })
    const onUpdate = vi.fn()
    await expect(requestBaseline('test', '前端', signal(), onUpdate, intercept(Response.json({ results }), sse(stream)))).resolves.toEqual(exampleRoadmap)
    expect(onUpdate).toHaveBeenCalledWith({ type: 'preview', preview: { kind: 'goal', text: draft.goal } })
  })

  it('preserves an emoji split across answer fragments', async () => {
    const withEmoji = structuredClone(draft)
    const node = withEmoji.stages[0].levels[0]
    node.outcome = `使用 🎸 完成练习。`
    const answer = JSON.stringify(withEmoji)
    const offset = answer.indexOf('🎸') + 1
    const data = frame({ content: answer.slice(0, offset) }) + frame({ content: answer.slice(offset) }) + frame({}, 'stop') + end
    const onUpdate = vi.fn()
    await requestBaseline('test', '尤克里里', signal(), onUpdate, intercept(Response.json({ results }), sse(data)))
    expect(onUpdate).toHaveBeenCalledWith({
      type: 'preview', preview: {
        kind: 'level', stage: 0, level: 0, complete: true,
        fields: { title: node.title, outcome: node.outcome, exercise: node.exercise, success: node.success },
      },
    })
  })

  it('does not mark a malformed level complete', async () => {
    const invalid = structuredClone(draft)
    invalid.stages[0].levels[0].modules[0].topics = []
    const onUpdate = vi.fn()
    const request = intercept(Response.json({ results }), ...Array.from({ length: 3 }, () => sse(completion(invalid))))
    await expect(requestBaseline('test', '前端', signal(), onUpdate, request)).rejects.toMatchObject({
      code: 'invalid_result', attempts: 3,
      issues: [{ path: ['stages', 0, 'levels', 0, 'modules', 0, 'topics'], message: '至少需要 1 项。' }],
    })
    expect(request).toHaveBeenCalledTimes(4)
    expect(onUpdate.mock.calls.map(([update]) => update).filter(({ type }) => type === 'retry')).toEqual([
      { type: 'retry', retry: 1, maxRetries: 2 }, { type: 'retry', retry: 2, maxRetries: 2 },
    ])
    expect(onUpdate).not.toHaveBeenCalledWith({
      type: 'preview', preview: expect.objectContaining({ kind: 'level', stage: 0, level: 0, complete: true }),
    })
  })

  it('dispatches a final SSE frame delimited by lone carriage returns', async () => {
    const data = completion().replace(/\r\n/g, '\r')
    const request = intercept(Response.json({ results }), sse(data))
    await expect(requestBaseline('test', '前端', signal(), vi.fn(), request)).resolves.toEqual(exampleRoadmap)
  })

  it('deduplicates search results, validates their evidence and bounds Unicode queries', async () => {
    const fetchMock = intercept(Response.json({ results: [null, { ...results[0], url: 'http://127.0.0.1/a' }, ...results, results[0]] }), sse(completion()))
    const onUpdate = vi.fn()
    await expect(requestBaseline('test', '🎸'.repeat(130), signal(), onUpdate, fetchMock)).resolves.toEqual(exampleRoadmap)
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ query: '🎸'.repeat(128), count: 12, need_content: false })
    expect(onUpdate.mock.calls[1][0].search.sources).toHaveLength(2)
  })

  it.each([{}, { results: [] }, { results: [{ ...results[0], url: 'javascript:abc' }] }])('stops before compiling if search produced no usable sources (%j)', async (payload) => {
    const request = intercept(Response.json(payload))
    const onUpdate = vi.fn()
    await expect(requestBaseline('test', '前端', signal(), onUpdate, request)).rejects.toMatchObject({ code: 'search' })
    expect(request).toHaveBeenCalledOnce()
    expect(onUpdate.mock.calls.map(([update]) => update.type)).toEqual(['searching'])
  })

  it.each([[401, 'unconfigured'], [402, 'balance'], [429, 'rate_limit'], [503, 'unavailable']])('does not surface or retry API errors (%s)', async (status, code) => {
    const request = intercept(new Response('sensitive response body', { status }))
    await expect(requestBaseline('test', '前端', signal(), vi.fn(), request)).rejects.toMatchObject({ code, message: code })
    expect(request).toHaveBeenCalledOnce()
  })

  it('does not send requests without a key or with an already canceled signal', async () => {
    const request = intercept()
    await expect(requestBaseline('', '前端', signal(), vi.fn(), request)).rejects.toMatchObject({ code: 'unconfigured' })
    await expect(requestBaseline('test', '前端', AbortSignal.abort(), vi.fn(), request)).rejects.toMatchObject({ name: 'AbortError' })
    expect(request).not.toHaveBeenCalled()
  })

  it.each([
    ['malformed SSE', 'data: nonsense\n\n', 'invalid_result'],
    ['missing terminator', frame({}, 'stop'), 'unavailable'],
    ['missing finish reason', frame({ content: '{}' }) + end, 'unavailable'],
    ['filtering', frame({ content: '{"title":"Draft"' }) + frame({}, 'content_filter') + end, 'refusal'],
    ['refusal', frame({ content: '{"refusal":true}' }) + frame({}, 'stop') + end, 'refusal'],
    ['interruption', frame({}, 'insufficient_system_resource') + end, 'unavailable'],
  ])('rejects %s without re-calling the model', async (_label, data, code) => {
    const request = intercept(Response.json({ results }), sse(data))
    const onUpdate = vi.fn()
    await expect(requestBaseline('test', '前端', signal(), onUpdate, request)).rejects.toMatchObject({ code })
    expect(request).toHaveBeenCalledTimes(2)
    expect(onUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'retry' }))
  })

  it.each([
    ['empty answer', frame({ content: ' ' }) + frame({}, 'stop') + end, '没有输出'],
    ['invalid JSON', frame({ content: 'NOT-JSON-MODEL-BODY' }) + frame({}, 'stop') + end, '不是合法 JSON'],
    ['truncation', frame({ content: '{"ti' }) + frame({}, 'length') + end, '达到长度上限'],
  ])('repairs %s with a diagnostic but not the failed output', async (_label, data, diagnostic) => {
    const request = intercept(Response.json({ results }), sse(data), sse(completion()))
    await expect(requestBaseline('test', '前端', signal(), vi.fn(), request)).resolves.toEqual(exampleRoadmap)
    const [, initial, retry] = request.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))
    expect(JSON.parse(retry.messages[1].content)).toEqual({
      ...JSON.parse(initial.messages[1].content), repair: { previousAttempt: 1, issues: [{ path: [], message: expect.stringContaining(diagnostic) }] },
    })
    expect(retry.messages).toHaveLength(2)
    expect(JSON.stringify(retry)).not.toContain('NOT-JSON-MODEL-BODY')
  })

  it.each(['prerequisite', 'source'])('identifies the bad %s reference, keeps the search, and accepts the fixed roadmap', async (kind) => {
    const invalid = structuredClone(draft)
    const node = invalid.stages[0].levels[0]
    const path = ['stages', 0, 'levels', 0, ...(kind === 'prerequisite' ? ['prerequisites', 0] : ['resources', 0, 'sourceId'])]
    if (kind === 'prerequisite') node.prerequisites = ['model-only-value']
    else node.resources[0].sourceId = 'model-only-value'
    const request = intercept(Response.json({ results }), sse(frame({ reasoning_content: 'PRIVATE-THOUGHT' }) + completion(invalid)), sse(completion()))
    const onUpdate = vi.fn()
    await expect(requestBaseline('test', '前端', signal(), onUpdate, request)).resolves.toEqual(exampleRoadmap)
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      'https://api.deepseek.com/v1/tools/search', 'https://api.deepseek.com/chat/completions', 'https://api.deepseek.com/chat/completions',
    ])
    const [, initial, retry] = request.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))
    expect(JSON.parse(retry.messages[1].content)).toEqual({
      ...JSON.parse(initial.messages[1].content),
      repair: { previousAttempt: 1, issues: [{ path, message: expect.stringContaining(kind === 'prerequisite' ? '先修' : '本次检索') }] },
    })
    expect(JSON.stringify(retry)).not.toMatch(/PRIVATE-THOUGHT|model-only-value/)
    const updates = onUpdate.mock.calls.map(([update]) => update)
    const retryIndex = updates.findIndex(({ type }) => type === 'retry')
    expect(updates[retryIndex]).toEqual({ type: 'retry', retry: 1, maxRetries: 2 })
    expect(updates.slice(retryIndex + 1)).toContainEqual({ type: 'preview', preview: { kind: 'title', text: draft.title } })
  })

  it('stops correction if the next model response refuses or returns a billing error', async () => {
    for (const [response, code] of [
      [sse(frame({ content: '{"refusal":true}' }) + frame({}, 'stop') + end), 'refusal'],
      [new Response('sensitive response body', { status: 402 }), 'balance'],
    ] as const) {
      const request = intercept(Response.json({ results }), sse(frame({ content: '{}' }) + frame({}, 'stop') + end), response)
      await expect(requestBaseline('test', '前端', signal(), vi.fn(), request)).rejects.toMatchObject({ code, message: code })
      expect(request).toHaveBeenCalledTimes(3)
    }
  })

  it('allows canceling before the repair request is sent', async () => {
    const controller = new AbortController()
    const request = intercept(Response.json({ results }), sse(frame({ content: '{}' }) + frame({}, 'stop') + end))
    const promise = requestBaseline('test', '前端', controller.signal, (update) => {
      if (update.type === 'retry') controller.abort()
    }, request)
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
    expect(request).toHaveBeenCalledTimes(2)
  })

  it.each(['cancel', 'timeout'])('releases the stream on %s after a draft has appeared', async (kind) => {
    const cancel = new AbortController()
    const upstream = teardown()
    const request = intercept(Response.json({ results }), sse(upstream.body))
    const onUpdate = vi.fn()
    const pending = requestBaseline('test', '前端', cancel.signal, onUpdate, request)
    upstream.push(frame({ content: '{"title":"Draft"' }))
    await vi.waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(4))
    const expected = kind === 'timeout' ? new GenerationError('timeout') : new DOMException('Canceled', 'AbortError')
    cancel.abort(expected)
    await expect(pending).rejects.toBe(expected)
    await vi.waitFor(() => expect(upstream.cancel).toHaveBeenCalledOnce())
    expect(onUpdate).toHaveBeenCalledTimes(4)
  })
})

describe('DeepSeek module revision', () => {
  const input = { levelId: 'html', moduleId: 'learning', feedback: '把主题说明改成一条具体练习。' }
  const revised = { title: 'HTML 练习', topics: [{ label: '段落', detail: '用两个段落分别介绍你的兴趣和技能。' }] }
  const response = (answer: object) => sse(frame({ reasoning_content: 'PRIVATE-THOUGHT' }) + frame({ content: JSON.stringify(answer) }) + frame({}, 'stop') + end)

  it('sends only the chosen module and its learning context and returns validated content', async () => {
    const request = intercept(response(revised))
    const onPhase = vi.fn()
    await expect(requestModuleRevision('test', exampleRoadmap, input, signal(), onPhase, request)).resolves.toEqual(revised)
    expect(request).toHaveBeenCalledOnce()
    expect(request.mock.calls[0][0]).toBe('https://api.deepseek.com/chat/completions')
    const body = JSON.parse(String(request.mock.calls[0][1]?.body))
    const { id: _, ...module } = exampleRoadmap.stages[0].levels[0].modules[0]
    expect(JSON.parse(body.messages[1].content)).toMatchObject({ feedback: input.feedback, module })
    expect(body.messages[0].content).toContain('Humanizer-zh')
    expect(onPhase.mock.calls).toEqual([['thinking'], ['writing']])
  })

  it('rejects replacement IDs, full-roadmap results and unknown module targets', async () => {
    for (const invalid of [{ ...revised, id: 'another-module' }, draft]) {
      await expect(requestModuleRevision('test', exampleRoadmap, input, signal(), vi.fn(), intercept(response(invalid))))
        .rejects.toMatchObject({ code: 'invalid_result' })
    }
    const request = intercept()
    await expect(requestModuleRevision('test', exampleRoadmap, { ...input, moduleId: 'missing' }, signal(), vi.fn(), request))
      .rejects.toMatchObject({ code: 'bad_request' })
    expect(request).not.toHaveBeenCalled()
  })
})
