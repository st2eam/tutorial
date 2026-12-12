import { type z } from 'zod'
import { deepSeekPost, generateObject, searchMaterials, type GenerationUpdate, type SearchSource } from './client'
import {
  checkSchema, outlineSchema, parseStep, profileSchema, quality, reportSchema, requireValid, selectionSchema,
  validateOutline, writingSchema, type GenerationCheckpoint, type RoadmapOutline, type StageDraft,
} from './generationContracts'
import { prompts } from './generationSteps'
import { describeModelIssues, ModelOutputError } from './roadmapDiagnostics'
import { GenerationError, TopicSchema, validateRoadmapCandidate, type Roadmap, type RoadmapDraftLevel } from './schema'

export type Step = 'analyzing' | 'searching' | 'planning' | 'checking' | 'writing' | 'reviewing'
export type FlowEvent = GenerationUpdate | { type: 'step'; step: Step; stageIndex?: number }
export type FlowOptions = {
  key: string
  signal: AbortSignal
  state: GenerationCheckpoint
  save: (state: GenerationCheckpoint) => void
  notify: (event: FlowEvent) => void
  request?: typeof fetch
}

async function timed<T>(parent: AbortSignal, seconds: number, run: (signal: AbortSignal) => Promise<T>) {
  parent.throwIfAborted()
  const controller = new AbortController()
  const abort = () => controller.abort(parent.reason)
  parent.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(() => controller.abort(new GenerationError('timeout')), seconds * 1000)
  try {
    const result = await run(controller.signal)
    controller.signal.throwIfAborted()
    return result
  } catch (error) {
    controller.signal.throwIfAborted()
    throw error
  } finally {
    clearTimeout(timer)
    parent.removeEventListener('abort', abort)
  }
}

function uniqueSources(state: GenerationCheckpoint) {
  const seen = new Set<string>()
  return state.searches.flatMap(search => search.sources).filter(source => {
    const url = new URL(source.url)
    url.hash = ''
    if (seen.has(url.href)) return false
    seen.add(url.href)
    return true
  })
}

function stepClient({ key, signal, state, save, notify, request = fetch }: FlowOptions) {
  function postFor(child: AbortSignal): ReturnType<typeof deepSeekPost> {
    const post = deepSeekPost(key, child, request)
    return (path, body) => {
      child.throwIfAborted()
      if (state.calls >= 32) throw new GenerationError('budget')
      state.calls++
      save(state)
      return post(path, body)
    }
  }
  function model<T>(task: keyof typeof prompts, schema: z.ZodType<T>, input: object,
    check?: (value: T) => void, updates = notify) {
    const long = task === 'write' || task === 'review'
    return timed(signal, long ? 180 : 120, child => generateObject(postFor(child), child, updates, {
      prompt: prompts[task], input, preview: task === 'write', compact: !long && task !== 'outline',
      validate(raw) {
        const value = parseStep(schema, raw)
        check?.(value)
        return value
      },
    }))
  }

  async function research(queries: string[], context: object) {
    notify({ type: 'step', step: 'searching' })
    while (!state.sources || state.refreshSources) {
      const all = [...queries, ...state.supplement]
      const missing = all.filter(q => !state.searches.some(item => item.parameters.query === q))
      for (let i = 0; i < missing.length; i += 2) {
        const batch = missing.slice(i, i + 2)
        const results = await Promise.allSettled(batch.map(async q => {
          const search = await timed(signal, 30, child => searchMaterials(postFor(child), q, child, notify))
          signal.throwIfAborted()
          const offset = all.indexOf(q) * 12
          search.sources.forEach((source, index) => { source.id = 'source-' + (offset + index + 1) })
          state.searches.push(search)
          save(state)
        }))
        const failure = results.find(result => result.status === 'rejected')
        if (failure?.status === 'rejected') throw failure.reason
      }
      const candidates = uniqueSources(state)
      const remaining = 2 - state.supplement.length
      const selection = await model('select', selectionSchema, { ...context, queries: all, candidates, remaining,
        problems: state.report?.issues.filter(i => i.scope === 'source'), outline: state.outline }, value => {
        value.supplement = value.supplement.map(q => q.replace(/\s+/gu, ' '))
        requireValid(new Set(value.sourceIds).size === value.sourceIds.length &&
          value.sourceIds.every(id => candidates.some(source => source.id === id)), '仅选择本次检索中不同的来源 ID。')
        requireValid(value.supplement.length <= remaining && new Set([...all, ...value.supplement]).size === all.length + value.supplement.length,
          '补充词不能重复或超过剩余额度。')
      })
      if (selection.supplement.length) state.supplement.push(...selection.supplement)
      else if (selection.sourceIds.length) {
        const selected = selection.sourceIds.map(id => candidates.find(item => item.id === id)!)
        // Keep the previous pool valid until the revised outline has passed validation.
        if (state.refreshSources) {
          const used = new Set(state.outline?.stages.flatMap(s => s.levels.flatMap(l => l.sourceIds)))
          for (const lesson of state.written) for (const ref of lesson.resources) used.add(ref.sourceId)
          const retained = state.sources?.filter(item => used.has(item.id)) ?? []
          state.sources = [...retained, ...selected.filter(item => !used.has(item.id))].slice(0, 24)
        } else state.sources = selected
        state.refreshSources = false
      } else throw new GenerationError('search')
      save(state)
    }
    return state.sources
  }
  return { model, research }
}

type Client = ReturnType<typeof stepClient>
type PlannedStage = RoadmapOutline['stages'][number]
function verifyStage(stage: StageDraft, target: PlannedStage, sources: SearchSource[]) {
  requireValid(stage.id === target.id && stage.title === target.title && stage.levels.length === target.levels.length,
    '必须严格返回指定阶段及目标等级数量。')
  stage.levels.forEach((level, i) => {
    const expected = target.levels[i]
    const path = ['stages', 0, 'levels', i]
    requireValid(level.id === expected.id && level.title === expected.title && level.outcome === expected.outcome &&
      level.optional === expected.optional && JSON.stringify(level.prerequisites) === JSON.stringify(expected.prerequisites),
      '等级顺序、ID、标题、成果、选修属性及先修必须与 target 一致。', path)
    const refs = level.resources.map(resource => resource.sourceId)
    requireValid(refs.some(id => expected.sourceIds.includes(id)) && new Set(refs).size === refs.length &&
      refs.every(id => sources.some(s => s.id === id)), '资料必须包含规划来源、来自所给资料且不能重复。', [...path, 'resources'])
    requireValid(new Set(level.modules.map(item => item.id)).size === level.modules.length, '模块 ID 不得重复。', [...path, 'modules'])
  })
}

async function plan(options: FlowOptions, client: Client, context: object, sources: SearchSource[]) {
  const { state, notify, save } = options
  for (let attempt = 0; !state.checked || state.replan; attempt++) {
    if (!state.outline || state.replan || state.feedback.length) {
      notify({ type: 'step', step: 'planning' })
      const old = state.outline
      const outline = await client.model('outline', outlineSchema, {
        ...context, sources, previous: old, feedback: state.feedback, report: state.report,
      }, value => validateOutline(value, sources))
      // Keep a lesson only when its specification and prerequisites are unchanged.
      const previous = new Map(old?.stages.flatMap(s => s.levels.map(l => [l.id, l])))
      const valid = new Set<string>()
      for (const level of outline.stages.flatMap(s => s.levels)) {
        const prior = previous.get(level.id)
        if (!prior || !level.prerequisites.every(id => valid.has(id))) continue
        if (JSON.stringify(prior) === JSON.stringify(level)) valid.add(level.id)
        else if (JSON.stringify({ ...prior, sourceIds: level.sourceIds }) === JSON.stringify(level)) {
          // A source-only edit can reuse the lesson, but must rebind its references.
          valid.add(level.id)
          if (!state.pending.includes(level.id)) state.pending.push(level.id)
        }
      }
      state.written = state.written.filter(level => valid.has(level.id))
      state.pending = state.pending.filter(id => valid.has(id))
      state.outline = outline
      state.feedback = []
      state.checked = false
      state.replan = false
      save(state)
    }
    notify({ type: 'step', step: 'checking' })
    const check = await client.model('check', checkSchema, { ...context, outline: state.outline, sources })
    state.feedback = check.issues
    state.checked = !check.issues.length
    save(state)
    if (!state.checked && attempt >= 2) throw new GenerationError('quality')
  }
  return state.outline!
}

async function writeStages(options: FlowOptions, client: Client, context: object, outline: RoadmapOutline, sources: SearchSource[]) {
  const { state, notify, save } = options
  const written = new Map(state.written.map(level => [level.id, level]))
  const stages: StageDraft[] = []
  for (const [stageIndex, stage] of outline.stages.entries()) {
    const levels = stage.levels.filter(level => !written.has(level.id) || state.pending.includes(level.id))
    if (levels.length) {
      notify({ type: 'step', step: 'writing', stageIndex })
      const target = { ...stage, levels }
      const issues = state.report?.issues.filter(i => i.scope === 'outline' ||
        (i.scope === 'stage' ? i.target === stage.id : levels.some(l => l.id === i.target))) ?? []
      const pool = sources.filter(s => levels.some(l => l.sourceIds.includes(s.id)) || issues.some(i => i.scope === 'source'))
      const previous = levels.flatMap(l => written.get(l.id) ?? [])
      const prior = stages.flatMap(s => s.levels.map(({ id, outcome, exercise }) => ({ id, outcome, exercise })))
      const result = await client.model('write', writingSchema, {
        ...context, outline, prior, target, sources: pool, previous, issues,
      }, value => verifyStage(value.stages[0], target, pool), event => {
        if (event.type !== 'preview') return notify(event)
        const p = event.preview
        if (p.kind !== 'level' || !levels[p.level]) return
        const level = stage.levels.indexOf(levels[p.level])
        notify({ type: 'preview', preview: { ...p, stage: stageIndex, level } })
      })
      for (const level of result.stages[0].levels) {
        const original = written.get(level.id)
        const local = issues.filter(i => i.scope === 'stage' || (i.scope !== 'outline' && i.target === level.id))
        let revised: RoadmapDraftLevel = level
        if (original && local.length && local.every(i => i.scope === 'practice')) {
          const { exercise, success, review } = level
          revised = { ...original, exercise, success, review }
        } else if (original && local.length && local.every(i => i.scope === 'source')) {
          revised = { ...original, resources: level.resources }
        }
        written.set(level.id, revised)
      }
      state.written = [...written.values()]
      state.pending = state.pending.filter(id => !levels.some(l => l.id === id))
      save(state)
    }
    stages.push({ id: stage.id, title: stage.title, levels: stage.levels.map(l => written.get(l.id)!) })
  }
  const result = validateRoadmapCandidate({ ...outline, stages }, sources)
  if (!result.success) throw new ModelOutputError(describeModelIssues(result.error.issues))
  return result.data
}

export async function requestRoadmap(options: FlowOptions): Promise<Roadmap | undefined> {
  const { state, signal, save, notify } = options
  signal.throwIfAborted()
  const topic = TopicSchema.parse(state.topic)
  const client = stepClient(options)
  if (!state.profile || (state.profile.questions.length && state.answers)) {
    notify({ type: 'step', step: 'analyzing' })
    const questions = state.profile?.questions
    if (questions) state.prompts = questions.map(question => question.label)
    state.profile = await client.model('profile', profileSchema, { topic, questions, answers: state.answers }, value => {
      requireValid(!state.answers || !value.questions.length, '已经完成提问，questions 必须为空。')
      value.queries = value.queries.map(q => q.replace(/\s+/gu, ' '))
      requireValid(new Set(value.queries).size === value.queries.length, '检索词不能重复。')
    })
    save(state)
  }
  if (state.profile.questions.length) return undefined
  const context = { topic, profile: state.profile, questions: state.prompts, answers: state.answers }
  while (true) {
    const sources = state.sources && !state.refreshSources ? state.sources : await client.research(state.profile.queries, context)
    const outline = await plan(options, client, context, sources)
    const roadmap = await writeStages(options, client, context, outline, sources)
    if (state.report && quality(state.report).passed) return roadmap
    notify({ type: 'step', step: 'reviewing' })
    const report = await client.model('review', reportSchema, { ...context, roadmap, evidence: sources }, value => {
      requireValid(quality(value).passed || value.issues.length, '评分未通过时须指出具体问题和修改建议。')
      for (const issue of value.issues) {
        requireValid(issue.scope === 'outline' ? issue.target === '' : issue.scope === 'stage'
          ? roadmap.stages.some(s => s.id === issue.target) : state.written.some(l => l.id === issue.target),
          '请引用实际阶段或等级 ID，全局问题 target 为空。')
      }
    })
    state.report = report
    if (quality(report).passed) {
      save(state)
      return roadmap
    }
    state.refreshSources = report.issues.some(i => i.scope === 'source')
    state.replan = report.issues.some(i => i.scope === 'outline' || i.scope === 'source')
    state.pending = roadmap.stages.flatMap(s => s.levels.filter(l => report.issues.some(i =>
      i.scope === 'stage' ? i.target === s.id : i.target === l.id)).map(l => l.id))
    if (state.rounds >= 2) {
      save(state)
      throw new GenerationError('quality')
    }
    state.rounds++
    save(state)
  }
}
