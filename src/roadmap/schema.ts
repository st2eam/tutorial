import { z } from 'zod'

export const TOPIC_LIMIT = 480
export const TopicSchema = z.string().trim().min(1).max(TOPIC_LIMIT)
export const ROADMAP_VERSION = 2
export const MAX_STAGES = 7
export const MAX_LEVELS_PER_STAGE = 6
export const MAX_LEVELS = 24

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/)
const text = (max: number) => z.string().trim().min(1).max(max)
const resourceRef = z.strictObject({ sourceId: id, use: text(140) })
const practiceFields = { exercise: text(360), success: text(240), review: text(180) }
const levelFields = {
  id,
  title: text(64),
  outcome: text(240),
  optional: z.boolean(),
  prerequisites: z.array(id).max(6),
}
const topic = z.strictObject({ label: text(80), detail: text(320) })
export const RoadmapModuleContentSchema = z.strictObject({ title: text(80), topics: z.array(topic).min(1).max(8) })
const modules = z.array(RoadmapModuleContentSchema.extend({ id })).max(9)
export type RoadmapModuleContent = z.infer<typeof RoadmapModuleContentSchema>
export const RevisionFeedbackSchema = text(1000)
const references = z.array(resourceRef).max(3)
const levelSchema = z.strictObject({
  ...levelFields,
  modules,
  resources: references,
  exercise: practiceFields.exercise.optional(),
  success: practiceFields.success.optional(),
  review: practiceFields.review.optional(),
})
export const RoadmapDraftLevelSchema = levelSchema.extend({
  ...practiceFields,
  modules: modules.min(1).max(3),
  resources: references.min(1),
})
const roadmapFields = { title: text(64), goal: text(280) }
const stageFields = { id, title: text(48) }
const stagesWith = <T extends z.ZodType>(level: T) => z.array(z.strictObject({
  ...stageFields,
  levels: z.array(level).min(1).max(MAX_LEVELS_PER_STAGE),
})).min(2).max(MAX_STAGES)

export const RoadmapDraftSchema = z.strictObject({ ...roadmapFields, stages: stagesWith(RoadmapDraftLevelSchema) })

export const roadmapEditRules = {
  route: roadmapFields,
  stageTitle: stageFields.title,
  level: { title: levelFields.title, outcome: levelFields.outcome, ...practiceFields },
  moduleTitle: RoadmapModuleContentSchema.shape.title,
  topic: topic.shape,
}

export function trustedWebUrl(value: string): string | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    const host = url.hostname.replace(/\.$/, '')
    if (url.username || url.password || !host.includes('.') || host.endsWith('.localhost') || /^[\d.]+$/.test(host)) return null
    return url.href
  } catch {
    return null
  }
}

const source = z.strictObject({ id, title: text(280), url: text(2000).refine(trustedWebUrl) })
const sources = z.array(source).max(24)

export const RoadmapSchema = z.strictObject({
  ...roadmapFields,
  version: z.literal(ROADMAP_VERSION),
  stages: stagesWith(levelSchema),
  sources,
}).superRefine(({ stages, sources }, ctx) => {
  const sourceIds = new Set(sources.map(({ id }) => id))
  const stageIds = new Set<string>()
  const seen = new Map<string, boolean>()
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message })
  if (sourceIds.size !== sources.length) issue(['sources'], '来源 ID 有重复。')
  if (stages.reduce((count, stage) => count + stage.levels.length, 0) > MAX_LEVELS) {
    issue(['stages'], `整条路线最多允许 ${MAX_LEVELS} 个等级。`)
  }
  for (const [stageIndex, stage] of stages.entries()) {
    const stagePath = ['stages', stageIndex]
    if (stageIds.has(stage.id)) issue([...stagePath, 'id'], '阶段 ID 与前面的阶段重复。')
    stageIds.add(stage.id)
    if (stage.levels.every(({ optional }) => optional)) issue([...stagePath, 'levels'], '每个阶段至少需要一个必修等级。')
    for (const [levelIndex, level] of stage.levels.entries()) {
      const levelPath = [...stagePath, 'levels', levelIndex]
      if (seen.has(level.id)) issue([...levelPath, 'id'], '等级 ID 与前面的等级重复。')
      if (new Set(level.modules.map(({ id }) => id)).size !== level.modules.length) issue([...levelPath, 'modules'], '同一等级内的模块 ID 不能重复。')
      if (new Set(level.prerequisites).size !== level.prerequisites.length) issue([...levelPath, 'prerequisites'], '先修等级不能重复。')
      for (const [index, requirement] of level.prerequisites.entries()) {
        const path = [...levelPath, 'prerequisites', index]
        if (!seen.has(requirement) || requirement === level.id) issue(path, '先修必须引用路线中已经出现的、不同于当前等级的等级 ID。')
        else if (!level.optional && seen.get(requirement) === true) issue(path, '必修等级不能依赖选修等级。')
      }
      seen.set(level.id, level.optional)
      const usedSources = new Set<string>()
      for (const [index, { sourceId }] of level.resources.entries()) {
        const path = [...levelPath, 'resources', index, 'sourceId']
        if (!sourceIds.has(sourceId)) issue(path, '资料来源 ID 必须来自本次检索结果。')
        else if (usedSources.has(sourceId)) issue(path, '同一等级不能重复引用同一个来源。')
        usedSources.add(sourceId)
      }
    }
  }
})

export type Roadmap = z.infer<typeof RoadmapSchema>
export type RoadmapLevel = z.infer<typeof levelSchema>
export type RoadmapSource = z.infer<typeof source>
export type RoadmapDraftLevel = z.infer<typeof RoadmapDraftLevelSchema>

const savedFields = {
  id: z.uuid(),
  topic: TopicSchema,
  createdAt: z.iso.datetime(),
  completed: z.array(id).max(MAX_LEVELS),
}
export const SavedRoadmapSchema = z.strictObject({ ...savedFields, roadmap: RoadmapSchema }).refine(({ roadmap, completed }) => {
  const levelIds = new Set(roadmap.stages.flatMap(({ levels }) => levels.map(({ id }) => id)))
  return new Set(completed).size === completed.length && completed.every((id) => levelIds.has(id))
})
export type SavedRoadmap = z.infer<typeof SavedRoadmapSchema>

const legacyRoadmapSchema = z.strictObject({
  ...roadmapFields,
  version: z.literal(1),
  sources: sources.min(1),
  stages: z.array(z.strictObject({
    ...stageFields,
    nodes: z.array(z.strictObject({ ...levelFields, ...practiceFields, resources: references.min(1) })).min(1).max(6),
  })).min(2).max(6),
})
export type LegacyRoadmap = z.infer<typeof legacyRoadmapSchema>

// Validate the old shape before converting it and apply all current reference/progress checks afterward.
const legacySavedRoadmap = z.strictObject({ ...savedFields, roadmap: legacyRoadmapSchema })
  .transform(({ roadmap, ...entry }): SavedRoadmap => ({
    ...entry,
    roadmap: {
      ...roadmap,
      version: ROADMAP_VERSION,
      stages: roadmap.stages.map(({ nodes, ...stage }) => ({
        ...stage, levels: nodes.map((node) => ({ ...node, modules: [] })),
      })),
    },
  })).pipe(SavedRoadmapSchema)

export const StoredRoadmapSchema = z.union([SavedRoadmapSchema, legacySavedRoadmap])

export function validateRoadmapCandidate(candidate: unknown, evidence: RoadmapSource[]) {
  const draft = RoadmapDraftSchema.safeParse(candidate)
  if (!draft.success) return draft
  const cited = new Set(draft.data.stages.flatMap(({ levels }) => levels.flatMap(({ resources }) => resources.map(({ sourceId }) => sourceId))))
  return RoadmapSchema.safeParse({
    ...draft.data,
    version: ROADMAP_VERSION,
    sources: evidence.filter(({ id }) => cited.has(id)).map(({ id, title, url }) => ({ id, title, url })),
  })
}

export function assembleRoadmap(candidate: unknown, evidence: RoadmapSource[]): Roadmap | undefined {
  const result = validateRoadmapCandidate(candidate, evidence)
  return result.success ? result.data : undefined
}

export type GenerationFailure = 'quality' | 'budget' | 'unconfigured' | 'bad_request' | 'rate_limit' | 'balance' | 'search' | 'refusal' | 'invalid_result' | 'timeout' | 'unavailable'

export class GenerationError extends Error {
  constructor(readonly code: GenerationFailure) {
    super(code)
  }
}
