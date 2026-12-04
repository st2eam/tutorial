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
  const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
  if (sourceIds.size !== sources.length) issue('Duplicate source ID')
  if (stages.reduce((count, stage) => count + stage.levels.length, 0) > MAX_LEVELS) issue('Too many levels')
  for (const stage of stages) {
    if (stageIds.has(stage.id)) issue('Duplicate stage ID')
    stageIds.add(stage.id)
    if (stage.levels.every(({ optional }) => optional)) issue('A stage needs a core level')
    for (const level of stage.levels) {
      if (seen.has(level.id)) issue('Duplicate level ID')
      if (new Set(level.modules.map(({ id }) => id)).size !== level.modules.length) issue('Duplicate module ID')
      if (new Set(level.prerequisites).size !== level.prerequisites.length) issue('Duplicate prerequisite')
      for (const requirement of level.prerequisites) {
        if (!seen.has(requirement) || requirement === level.id) issue('Prerequisites must appear before the level')
        if (!level.optional && seen.get(requirement) === true) issue('A core level cannot require an optional level')
      }
      seen.set(level.id, level.optional)
      const references = level.resources.map(({ sourceId }) => sourceId)
      if (new Set(references).size !== references.length || references.some((ref) => !sourceIds.has(ref))) issue('Invalid source reference')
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

export function assembleRoadmap(candidate: unknown, evidence: RoadmapSource[]): Roadmap | undefined {
  const draft = RoadmapDraftSchema.safeParse(candidate)
  if (!draft.success) return undefined
  const cited = new Set(draft.data.stages.flatMap(({ levels }) => levels.flatMap(({ resources }) => resources.map(({ sourceId }) => sourceId))))
  const result = RoadmapSchema.safeParse({
    ...draft.data,
    version: ROADMAP_VERSION,
    sources: evidence.filter(({ id }) => cited.has(id)).map(({ id, title, url }) => ({ id, title, url })),
  })
  return result.success ? result.data : undefined
}

export type GenerationFailure = 'unconfigured' | 'bad_request' | 'rate_limit' | 'balance' | 'search' | 'refusal' | 'invalid_result' | 'timeout' | 'unavailable'

export class GenerationError extends Error {
  constructor(readonly code: GenerationFailure) {
    super(code)
  }
}
