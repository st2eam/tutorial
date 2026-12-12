import { describe, expect, it, vi } from 'vitest'
import { exampleRoadmap } from './fixtures'
import { checkpointSchema, newCheckpoint, quality, restoreCheckpoint, type QualityReport } from './generationContracts'
import { requestRoadmap, type FlowOptions } from './generationFlow'

const { title, goal, stages, sources } = exampleRoadmap
const profile = { goal, background: '入门', constraints: [], assumptions: [], questions: [], queries: ['HTML 基础', 'CSS 案例', '前端项目'] }
const results = sources.map(source => ({ ...source, summary: '相关示例', snippet: '示例' }))
const selection = { sourceIds: sources.map(s => s.id), supplement: [] }
const outline = { title, goal, stages: stages.map(s => ({ ...s, levels: s.levels.map(l => ({
  id: l.id, title: l.title, outcome: l.outcome, optional: l.optional, prerequisites: l.prerequisites,
  sourceIds: l.resources.map(r => r.sourceId),
})) })) }
const check = { issues: [] }
const good: QualityReport = {
  scores: { goal: 90, coverage: 90, sequence: 90, teaching: 90, practice: 90, assessment: 90, evidence: 90, concision: 90 },
  issues: [],
}
const bad: QualityReport = { ...good, issues: [
  { severity: 'critical', scope: 'practice', target: 'html', reason: '缺少可观察结果', suggestion: '写清验收标准' },
] }
const lessons = stages.map(stage => ({ stages: [stage] }))
const initial = [profile, selection, outline, check, ...lessons]
function stream(value: unknown) {
  const frame = (delta: object, finish_reason: string | null) => 'data: ' + JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] }) + '\n\n'
  return new Response(frame({ content: JSON.stringify(value) }, null) + frame({}, 'stop') + 'data: [DONE]\n\n',
    { headers: { 'Content-Type': 'text/event-stream' } })
}
function setup(...replies: unknown[]) {
  const controller = new AbortController()
  const inputs: Record<string, any>[] = []
  const queries: string[] = []
  const snapshots: string[] = []
  const notify = vi.fn()
  const request = vi.fn<typeof fetch>(async (_, init) => {
    const body = JSON.parse(String(init?.body))
    if (body.query) {
      queries.push(body.query)
      return Response.json({ results })
    }
    inputs.push(JSON.parse(body.messages[1].content))
    const next = replies.shift()
    if (next === undefined) throw new Error('Unexpected model call')
    return next instanceof Response ? next : stream(next)
  })
  const options: FlowOptions = {
    key: 'fake-test-key', signal: controller.signal, state: newCheckpoint('零基础做网站'), request, notify,
    save(state) { snapshots.push(JSON.stringify(checkpointSchema.parse(state))) },
  }
  return { options, run: () => requestRoadmap(options), queries, inputs, snapshots, controller, notify, request }
}

describe('staged generation', () => {
  it('uses the full goal, deduplicates evidence and previews global positions', async () => {
    const { run, options, inputs, queries, notify, snapshots } = setup(...initial, good)
    options.state.topic = '网页'.repeat(100) + '只用手机'
    await expect(run()).resolves.toEqual(exampleRoadmap)
    expect(inputs[0].topic).toBe(options.state.topic)
    expect(queries).toEqual(profile.queries)
    expect(inputs[1].candidates).toHaveLength(2)
    expect(inputs[5].prior).toHaveLength(3)
    expect(notify).toHaveBeenCalledWith({ type: 'preview', preview: expect.objectContaining({ stage: 1, level: 1, complete: true }) })
    expect(snapshots.join('')).not.toMatch(/fake-test-key|reasoning_content/)
    expect(options.state.calls).toBe(10)
  })

  it.each(['', '做作品集'])('asks once and accepts skipping or answering (%s)', async answer => {
    const questions = [{ label: '目的', options: ['做作品集', '写博客'] }]
    const { run, options, inputs, queries } = setup({ ...profile, questions }, ...initial, good)
    await expect(run()).resolves.toBeUndefined()
    expect(queries).toHaveLength(0)
    options.state.answers = answer ? [answer] : []
    await expect(run()).resolves.toEqual(exampleRoadmap)
    expect(inputs[1]).toMatchObject({ questions, answers: options.state.answers })
  })

  it('fills evidence gaps once and enforces selection from the search pool', async () => {
    const { run, queries, inputs } = setup(profile, { ...selection, supplement: ['补充案例', '易错点'] },
      { sourceIds: ['invented'], supplement: [] }, ...initial.slice(1), good)
    await run()
    expect(queries).toHaveLength(5)
    expect(inputs[3].repair.issues[0].message).toContain('本次检索')
    expect(inputs[3].remaining).toBe(0)
  })

  it('fixes prerequisites and repeats structural review before writing', async () => {
    const invalid = structuredClone(outline)
    invalid.stages[0].levels[0].prerequisites = ['css']
    const { run, inputs } = setup(profile, selection, invalid, outline, { issues: ['先讲布局'] }, ...initial.slice(2), good)
    await run()
    expect(inputs[3].repair.issues[0].message).toContain('先修')
    expect(inputs[5].feedback).toEqual(['先讲布局'])
    expect(inputs[7].target.id).toBe(stages[0].id)
  })

  it('resumes after a failed stage using validated session data', async () => {
    const { run, options, queries, snapshots, inputs } = setup(...initial.slice(0, -1), new Response('', { status: 429 }), lessons[1], good)
    await expect(run()).rejects.toMatchObject({ code: 'rate_limit' })
    expect(options.state.written).toHaveLength(3)
    vi.stubGlobal('sessionStorage', { getItem: () => snapshots[snapshots.length - 1] })
    try {
      options.state = restoreCheckpoint()!
      await expect(run()).resolves.toEqual(exampleRoadmap)
      expect(queries).toHaveLength(3)
      expect(inputs.filter(i => i.target?.id === 'foundation')).toHaveLength(1)
    } finally { vi.unstubAllGlobals() }
  })

  it('rejects changed IDs and repairs just the requested practice', async () => {
    const first = stages[0].levels[0]
    const fixed = { stages: [{ ...stages[0], levels: [{ ...first, success: '新检查', modules: [{ ...first.modules[0], title: '不应保留' }] }] }] }
    const invalid = structuredClone(fixed)
    invalid.stages[0].levels[0].id = 'other'
    const { run, inputs, options } = setup(...initial, bad, invalid, fixed, good)
    const expected = structuredClone(exampleRoadmap)
    expected.stages[0].levels[0].success = '新检查'
    await expect(run()).resolves.toEqual(expected)
    expect(inputs[7].target.levels).toHaveLength(1)
    expect(inputs[7].previous).toEqual([first])
    expect(inputs[8].repair).toBeDefined()
    expect(options.state.rounds).toBe(1)
  })

  it('blocks failed reviews after two rounds, keeps issues and supports manual repair', async () => {
    const patch = { stages: [{ ...stages[0], levels: [stages[0].levels[0]] }] }
    const { run, options } = setup(...initial, bad, patch, bad, patch, bad, patch, good)
    await expect(run()).rejects.toMatchObject({ code: 'quality' })
    expect(options.state).toMatchObject({ rounds: 2, pending: ['html'], report: bad })
    await expect(run()).resolves.toEqual(exampleRoadmap)
  })

  it('replans only changed stages and runs a fresh independent review', async () => {
    const next = structuredClone(outline)
    next.stages[1].levels[1].title = '网格进阶'
    const update = { stages: [{ ...stages[1], levels: [{ ...stages[1].levels[1], title: '网格进阶' }] }] }
    const { run, inputs } = setup(...initial, { ...bad, issues: [{ ...bad.issues[0], scope: 'outline', target: '' }] },
      next, check, update, good)
    expect((await run())?.stages[1].levels[1].title).toBe('网格进阶')
    expect(inputs[9].target.levels).toHaveLength(1)
    expect(inputs[10].roadmap).toBeDefined()
  })

  it('rechecks evidence after an unsupported citation without repeating completed searches', async () => {
    const issue = { ...bad.issues[0], scope: 'source' }
    const updated = structuredClone(outline)
    updated.stages[0].levels[0].sourceIds = ['source-2']
    const resources = [{ sourceId: 'source-2', use: '比较两个实例' }]
    const patch = { stages: [{ ...stages[0], levels: [{ ...stages[0].levels[0], resources, exercise: '不应改动' }] }] }
    const { run, inputs, queries } = setup(...initial, { ...bad, issues: [issue] },
      { ...selection, supplement: ['HTML 示例'] }, selection, updated, check, patch, good)
    const expected = structuredClone(exampleRoadmap)
    expected.stages[0].levels[0].resources = resources
    await expect(run()).resolves.toEqual(expected)
    expect(queries).toEqual([...profile.queries, 'HTML 示例'])
    expect(inputs[7].problems).toEqual([issue])
    expect(inputs[11].target.levels).toHaveLength(1)
  })

  it('keeps the shared request budget on resume', async () => {
    const { run, options, request } = setup(profile)
    options.state.calls = 31
    await expect(run()).rejects.toMatchObject({ code: 'budget' })
    await expect(run()).rejects.toMatchObject({ code: 'budget' })
    expect(request).toHaveBeenCalledOnce()
  })

  it('aborts a pending pair of searches and does not start more', async () => {
    const { run, options, controller } = setup()
    options.state.profile = profile
    const request = vi.fn<typeof fetch>((_, init) => new Promise((_, reject) => {
      init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason))
    }))
    options.request = request
    const promise = run()
    expect(request).toHaveBeenCalledTimes(2)
    controller.abort()
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('times out search without retrying', async () => {
    vi.useFakeTimers()
    try {
      const { run, options } = setup()
      options.state.profile = profile
      options.request = (_, init) => new Promise((_, reject) => {
        init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason))
      })
      const result = expect(run()).rejects.toMatchObject({ code: 'timeout' })
      await vi.advanceTimersByTimeAsync(30_000)
      await result
      expect(options.state.calls).toBe(2)
    } finally { vi.useRealTimers() }
  })

  it('does not restore a damaged checkpoint or a forged source', async () => {
    const { run, options } = setup(...initial, good)
    await run()
    const original = checkpointSchema.parse(JSON.parse(JSON.stringify(options.state)))
    vi.stubGlobal('sessionStorage', { getItem: () => JSON.stringify(original) })
    try {
      expect(restoreCheckpoint()).toBeDefined()
      original.sources![0].url = 'https://example.org/wrong'
      expect(restoreCheckpoint()).toBeUndefined()
      original.sources![0].url = options.state.sources![0].url
      original.calls = 33
      expect(restoreCheckpoint()).toBeUndefined()
    } finally { vi.unstubAllGlobals() }
  })

  it('gates on aggregate, lowest dimension and critical defects independently', () => {
    expect(quality(good)).toEqual({ total: 90, passed: true })
    expect(quality(bad).passed).toBe(false)
    expect(quality({ ...good, scores: { ...good.scores, concision: 69 } }).passed).toBe(false)
    expect(quality({ ...good, scores: { ...good.scores, goal: 70, practice: 70 } })).toEqual({ total: 84, passed: false })
  })
})
