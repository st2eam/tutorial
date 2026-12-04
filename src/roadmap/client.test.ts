import { describe, expect, it, vi } from 'vitest'
import { requestModuleRevision, requestRoadmap } from './client'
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
    const result = requestRoadmap('sk-test', '学前端', requestSignal, onUpdate, fetchMock).then((value) => { resolved(); return value })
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
    await expect(requestRoadmap('test', '前端', signal(), onUpdate, intercept(Response.json({ results }), sse(stream)))).resolves.toEqual(exampleRoadmap)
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
    await requestRoadmap('test', '尤克里里', signal(), onUpdate, intercept(Response.json({ results }), sse(data)))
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
    await expect(requestRoadmap('test', '前端', signal(), onUpdate, intercept(Response.json({ results }), sse(completion(invalid))))).rejects.toMatchObject({ code: 'invalid_result' })
    expect(onUpdate).not.toHaveBeenCalledWith({
      type: 'preview', preview: expect.objectContaining({ kind: 'level', stage: 0, level: 0, complete: true }),
    })
  })

  it('dispatches a final SSE frame delimited by lone carriage returns', async () => {
    const data = completion().replace(/\r\n/g, '\r')
    const request = intercept(Response.json({ results }), sse(data))
    await expect(requestRoadmap('test', '前端', signal(), vi.fn(), request)).resolves.toEqual(exampleRoadmap)
  })

  it('deduplicates search results, validates their evidence and bounds Unicode queries', async () => {
    const fetchMock = intercept(Response.json({ results: [null, { ...results[0], url: 'http://127.0.0.1/a' }, ...results, results[0]] }), sse(completion()))
    const onUpdate = vi.fn()
    await expect(requestRoadmap('test', '🎸'.repeat(130), signal(), onUpdate, fetchMock)).resolves.toEqual(exampleRoadmap)
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ query: '🎸'.repeat(128), count: 12, need_content: false })
    expect(onUpdate.mock.calls[1][0].search.sources).toHaveLength(2)
  })

  it.each([{}, { results: [] }, { results: [{ ...results[0], url: 'javascript:abc' }] }])('stops before compiling if search produced no usable sources (%j)', async (payload) => {
    const request = intercept(Response.json(payload))
    const onUpdate = vi.fn()
    await expect(requestRoadmap('test', '前端', signal(), onUpdate, request)).rejects.toMatchObject({ code: 'search' })
    expect(request).toHaveBeenCalledOnce()
    expect(onUpdate.mock.calls.map(([update]) => update.type)).toEqual(['searching'])
  })

  it.each([[401, 'unconfigured'], [402, 'balance'], [429, 'rate_limit'], [503, 'unavailable']])('does not surface or retry API errors (%s)', async (status, code) => {
    const request = intercept(new Response('sensitive response body', { status }))
    await expect(requestRoadmap('test', '前端', signal(), vi.fn(), request)).rejects.toMatchObject({ code, message: code })
    expect(request).toHaveBeenCalledOnce()
  })

  it('does not send requests without a key or with an already canceled signal', async () => {
    const request = intercept()
    await expect(requestRoadmap('', '前端', signal(), vi.fn(), request)).rejects.toMatchObject({ code: 'unconfigured' })
    await expect(requestRoadmap('test', '前端', AbortSignal.abort(), vi.fn(), request)).rejects.toMatchObject({ name: 'AbortError' })
    expect(request).not.toHaveBeenCalled()
  })

  it.each([
    ['malformed SSE', 'data: nonsense\n\n', 'invalid_result'],
    ['missing terminator', frame({}, 'stop'), 'unavailable'],
    ['missing finish reason', frame({ content: '{}' }) + end, 'unavailable'],
    ['empty answer', frame({ content: ' ' }) + frame({}, 'stop') + end, 'invalid_result'],
    ['truncation', frame({ content: '{"ti' }) + frame({}, 'length') + end, 'invalid_result'],
    ['filtering', frame({ content: '{"title":"Draft"' }) + frame({}, 'content_filter') + end, 'refusal'],
    ['refusal', frame({ content: '{"refusal":true}' }) + frame({}, 'stop') + end, 'refusal'],
    ['interruption', frame({}, 'insufficient_system_resource') + end, 'unavailable'],
  ])('rejects %s without a complete route', async (_label, data, code) => {
    await expect(requestRoadmap('test', '前端', signal(), vi.fn(), intercept(Response.json({ results }), sse(data)))).rejects.toMatchObject({ code })
  })

  it.each(['prerequisite', 'source'])('validates %s references against the complete answer and search result', async (kind) => {
    const invalid = structuredClone(draft)
    const node = invalid.stages[0].levels[0]
    if (kind === 'prerequisite') node.prerequisites = ['missing']
    else node.resources[0].sourceId = 'not-searched'
    await expect(requestRoadmap('test', '前端', signal(), vi.fn(), intercept(Response.json({ results }), sse(completion(invalid))))).rejects.toMatchObject({ code: 'invalid_result' })
  })

  it.each(['cancel', 'timeout'])('releases the stream on %s after a draft has appeared', async (kind) => {
    const cancel = new AbortController()
    const upstream = teardown()
    const request = intercept(Response.json({ results }), sse(upstream.body))
    const onUpdate = vi.fn()
    const pending = requestRoadmap('test', '前端', cancel.signal, onUpdate, request)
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
