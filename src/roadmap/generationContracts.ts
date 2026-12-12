import { z } from 'zod'
import { RoadmapDraftLevelSchema, RoadmapDraftSchema, RoadmapSchema, TopicSchema, MAX_STAGES, MAX_LEVELS, MAX_LEVELS_PER_STAGE, trustedWebUrl } from './schema'
import { describeModelIssues, ModelOutputError } from './roadmapDiagnostics'

const text = (max: number) => z.string().trim().min(1).max(max)
const query = text(128)
const id = RoadmapDraftLevelSchema.shape.id
const question = z.strictObject({ label: text(100), options: z.array(text(60)).min(2).max(5) })
export type ClarificationQuestion = z.infer<typeof question>
export const profileSchema = z.strictObject({
  goal: text(280), background: text(180), constraints: z.array(text(160)).max(8),
  assumptions: z.array(text(140)).max(4), questions: z.array(question).max(3),
  queries: z.array(query).min(3).max(5),
})
export type LearningProfile = z.infer<typeof profileSchema>
export const selectionSchema = z.strictObject({
  sourceIds: z.array(id).max(24), supplement: z.array(query).max(2),
})
const evidence = z.strictObject({ id, title: text(280), url: text(2000).refine(value => !!trustedWebUrl(value)), evidence: text(800) })
const search = z.strictObject({
  parameters: z.strictObject({ query, count: z.literal(12), need_content: z.literal(false) }),
  sources: z.array(evidence).max(12),
})
export type ResearchBundle = z.infer<typeof search>[]
const outlineLevel = RoadmapDraftLevelSchema.pick({ id: true, title: true, outcome: true, optional: true, prerequisites: true })
  .extend({ sourceIds: z.array(id).min(1).max(3) })
const stage = RoadmapDraftSchema.shape.stages.element
export const outlineSchema = RoadmapDraftSchema.extend({
  stages: z.array(stage.extend({ levels: z.array(outlineLevel).min(1).max(MAX_LEVELS_PER_STAGE) })).min(2).max(MAX_STAGES),
})
export type RoadmapOutline = z.infer<typeof outlineSchema>
export const writingSchema = z.strictObject({ stages: z.array(stage).length(1) })
export type StageDraft = z.infer<typeof stage>
export const checkSchema = z.strictObject({ issues: z.array(text(220)).max(8) })
export const weights = {
  goal: 15, coverage: 15, sequence: 15, teaching: 15, practice: 15, assessment: 10, evidence: 10, concision: 5,
} as const
const score = z.int().min(0).max(100)
export const reportSchema = z.strictObject({
  scores: z.strictObject({
    goal: score, coverage: score, sequence: score, teaching: score, practice: score,
    assessment: score, evidence: score, concision: score,
  }),
  issues: z.array(z.strictObject({
    scope: z.enum(['outline', 'stage', 'level', 'practice', 'source']),
    target: z.string().max(40), severity: z.enum(['critical', 'minor']),
    reason: text(220), suggestion: text(240),
  })).max(16),
})
export type QualityReport = z.infer<typeof reportSchema>
export function quality(report: QualityReport) {
  const total = (Object.keys(weights) as (keyof typeof weights)[])
    .reduce((sum, key) => sum + report.scores[key] * weights[key], 0) / 100
  return { total, passed: total >= 85 && Math.min(...Object.values(report.scores)) >= 70
    && !report.issues.some(issue => issue.severity === 'critical') }
}

export function requireValid(condition: unknown, message: string, path: (number | string)[] = []): asserts condition {
  if (!condition) throw new ModelOutputError([{ path, message }])
}
export function parseStep<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw)
  if (!result.success) throw new ModelOutputError(describeModelIssues(result.error.issues))
  return result.data
}

// Run the same dependency and source checks as a saved route before writing any lessons.
export function validateOutline(outline: RoadmapOutline, sources: z.infer<typeof evidence>[]) {
  parseStep(RoadmapSchema, {
    ...outline, version: 2, sources: sources.map(({ id, title, url }) => ({ id, title, url })),
    stages: outline.stages.map(s => ({ ...s, levels: s.levels.map(({ sourceIds, ...level }) => ({
      ...level, modules: [], resources: sourceIds.map(sourceId => ({ sourceId, use: '规划' })),
    })) })),
  })
}

export const checkpointSchema = z.strictObject({
  version: z.literal(1), topic: TopicSchema, calls: z.int().min(0).max(32),
  prompts: z.array(text(100)).max(3).optional(),
  profile: profileSchema.optional(), answers: z.array(z.string().max(240)).max(3).optional(),
  searches: z.array(search).max(7), supplement: z.array(query).max(2),
  sources: z.array(evidence).max(24).optional(),
  outline: outlineSchema.optional(), feedback: checkSchema.shape.issues, checked: z.boolean(),
  written: z.array(RoadmapDraftLevelSchema).max(MAX_LEVELS),
  report: reportSchema.optional(), rounds: z.int().min(0).max(2),
  refreshSources: z.boolean(), pending: z.array(id).max(MAX_LEVELS), replan: z.boolean(),
})
export type GenerationCheckpoint = z.infer<typeof checkpointSchema>
export function newCheckpoint(topic: string): GenerationCheckpoint {
  return { version: 1, topic, calls: 0, searches: [], supplement: [], feedback: [], checked: false,
    written: [], rounds: 0, pending: [], replan: false, refreshSources: false }
}
export const checkpointKey = 'shiyi.roadmap.generation.v1'
export function restoreCheckpoint() {
  try {
    const state = checkpointSchema.parse(JSON.parse(sessionStorage.getItem(checkpointKey) ?? 'null'))
    if ((state.checked || state.written.length) && !state.outline) return
    if (state.outline && !state.sources) return
    if (state.outline) validateOutline(state.outline, state.sources ?? [])
    if (state.sources?.some(item => !state.searches.some(search => search.sources.some(source =>
      source.url === item.url && source.id === item.id && source.title === item.title && source.evidence === item.evidence)))) return
    return state
  } catch { return undefined }
}
