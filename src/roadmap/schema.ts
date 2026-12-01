import { z } from 'zod'

export const TOPIC_LIMIT = 480
export const TopicSchema = z.string().trim().min(1).max(TOPIC_LIMIT)

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/)
const text = (max: number) => z.string().trim().min(1).max(max)
const node = z.strictObject({
  id,
  title: text(64),
  outcome: text(240),
  exercise: text(360),
  success: text(240),
  review: text(180),
  optional: z.boolean(),
  prerequisites: z.array(id).max(6),
  resources: z.array(z.strictObject({ sourceId: id, use: text(140) })).min(1).max(3),
})

export const RoadmapDraftSchema = z.strictObject({
  title: text(64),
  goal: text(280),
  stages: z.array(z.strictObject({
    id,
    title: text(48),
    nodes: z.array(node).min(1).max(6),
  })).min(2).max(6),
})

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

export const RoadmapSchema = RoadmapDraftSchema.extend({
  version: z.literal(1),
  sources: z.array(source).min(1).max(24),
}).superRefine(({ stages, sources }, ctx) => {
  const sourceIds = new Set(sources.map(({ id }) => id))
  const stageIds = new Set<string>()
  const seen = new Map<string, boolean>()
  const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
  if (sourceIds.size !== sources.length) issue('Duplicate source ID')
  if (stages.flatMap((stage) => stage.nodes).length > 24) issue('Too many nodes')
  for (const stage of stages) {
    if (stageIds.has(stage.id)) issue('Duplicate stage ID')
    stageIds.add(stage.id)
    if (stage.nodes.every(({ optional }) => optional)) issue('A stage needs a core node')
    for (const node of stage.nodes) {
      if (seen.has(node.id)) issue('Duplicate node ID')
      if (new Set(node.prerequisites).size !== node.prerequisites.length) issue('Duplicate prerequisite')
      for (const requirement of node.prerequisites) {
        if (!seen.has(requirement) || requirement === node.id) issue('Prerequisites must appear before the node')
        if (!node.optional && seen.get(requirement) === true) issue('A core node cannot require an optional node')
      }
      seen.set(node.id, node.optional)
      const references = node.resources.map(({ sourceId }) => sourceId)
      if (new Set(references).size !== references.length || references.some((ref) => !sourceIds.has(ref))) issue('Invalid source reference')
    }
  }
})

export type Roadmap = z.infer<typeof RoadmapSchema>
export type RoadmapNode = z.infer<typeof node>
export type RoadmapSource = z.infer<typeof source>

export const SavedRoadmapSchema = z.strictObject({
  id: z.uuid(),
  topic: TopicSchema,
  createdAt: z.iso.datetime(),
  roadmap: RoadmapSchema,
  completed: z.array(id).max(24),
}).refine(({ roadmap, completed }) => {
  const nodeIds = new Set(roadmap.stages.flatMap(({ nodes }) => nodes.map(({ id }) => id)))
  return new Set(completed).size === completed.length && completed.every((id) => nodeIds.has(id))
})
export type SavedRoadmap = z.infer<typeof SavedRoadmapSchema>

export const FailureCode = z.enum(['unconfigured', 'bad_request', 'busy', 'search', 'refusal', 'invalid_result', 'timeout', 'unavailable'])
export const GenerationEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('searching') }),
  z.object({ type: z.literal('planning') }),
  z.object({ type: z.literal('complete'), roadmap: RoadmapSchema }),
  z.object({ type: z.literal('error'), code: FailureCode }),
])
export type GenerationEvent = z.infer<typeof GenerationEventSchema>
export type GenerationFailure = z.infer<typeof FailureCode>
