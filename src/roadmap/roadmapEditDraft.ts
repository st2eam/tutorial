import { z } from 'zod'
import { roadmapEditRules as rules, SavedRoadmapSchema, type Roadmap } from './schema'

export const practiceFields = [
  { name: 'exercise', label: '练习' },
  { name: 'success', label: '完成标准' },
  { name: 'review', label: '复习' },
] as const

const id = '[a-z0-9][a-z0-9-]{0,39}'
const topicGroupSchema = z.string().regex(new RegExp(`^level/${id}/module/${id}$`))
const addressSchema = z.string().regex(new RegExp(
  `^(?:route/(?:title|goal)|stage/${id}/title|level/${id}/(?:title|outcome|exercise|success|review|module/${id}/(?:title|[0-7]/(?:label|detail))))$`,
))
const topicListSchema = z.array(z.strictObject(rules.topic)).min(1).max(8)
const draftSchema = z.strictObject({
  version: z.literal(1),
  changes: z.record(addressSchema, z.strictObject({ original: z.string().max(360), raw: z.string().max(360) })),
  topicBases: z.record(topicGroupSchema, topicListSchema),
  provisional: SavedRoadmapSchema.optional(),
})
export type RoadmapDraft = z.infer<typeof draftSchema>
export const emptyEditDraft: RoadmapDraft = { version: 1, changes: {}, topicBases: {} }

export type EditField = {
  key: string; label: string; value: string; limit: number; check: z.ZodString;
  multiline?: boolean; optional?: boolean; topicGroup?: string;
}

type EditSection = { key: string; label: string; title: string; fields: EditField[] }

// The same descriptors drive inputs, validation, and write targeting. Closures
// only touch the provided roadmap, which is cloned before applying a batch.
function editModel(roadmap: Roadmap) {
  const sections = new Map<string, EditSection>()
  const fields = new Map<string, EditField & { write: (value: string) => void }>()
  const topicLists = new Map<string, RoadmapDraft['topicBases'][string]>()
  function section(key: string, label: string, title: string) {
    const result: EditSection = { key, label, title, fields: [] }
    sections.set(key, result)
    return result
  }
  function add<T extends object, K extends keyof T & string>(target: EditSection, path: string, object: T, name: K,
    label: string, check: z.ZodString, options: Pick<EditField, 'multiline' | 'optional' | 'topicGroup'> = {}) {
    const field = {
      key: `${path}/${name}`, label, check, limit: check.maxLength!, value: String(object[name] ?? ''), ...options,
      write(value: string) {
        if (options.optional && !value) delete object[name]
        else Object.assign(object, { [name]: value })
      },
    }
    target.fields.push(field)
    fields.set(field.key, field)
  }

  const route = section('route', '路线信息', roadmap.title)
  add(route, route.key, roadmap, 'title', '路线名称', rules.route.title)
  add(route, route.key, roadmap, 'goal', '学习目标', rules.route.goal, { multiline: true })
  let index = 0
  for (const stage of roadmap.stages) {
    const group = section(`stage/${stage.id}`, '阶段名称', stage.title)
    add(group, group.key, stage, 'title', '阶段名称', rules.stageTitle)
    for (const level of stage.levels) {
      const item = section(`level/${level.id}`, `第 ${index++} 级`, level.title)
      add(item, item.key, level, 'title', '等级名称', rules.level.title)
      add(item, item.key, level, 'outcome', '学习成果', rules.level.outcome, { multiline: true })
      for (const { name, label } of practiceFields) add(item, item.key, level, name, label, rules.level[name], { multiline: true, optional: true })
      level.modules.forEach((module, moduleIndex) => {
        const path = `${item.key}/module/${module.id}`
        topicLists.set(path, module.topics)
        add(item, path, module, 'title', `模块 ${moduleIndex + 1} 名称`, rules.moduleTitle)
        module.topics.forEach((topic, i) => {
          add(item, `${path}/${i}`, topic, 'label', `主题 ${i + 1} 名称`, rules.topic.label, { topicGroup: path })
          add(item, `${path}/${i}`, topic, 'detail', `主题 ${i + 1} 内容`, rules.topic.detail, { topicGroup: path, multiline: true })
        })
      })
    }
  }
  return { sections, fields, topicLists }
}

export { editModel as roadmapEditModel }
export const editSectionKey = (key: string) => key.split('/').slice(0, key.startsWith('route/') ? 1 : 2).join('/')

export function parseEditDraft(raw: string | null, routeId: string): RoadmapDraft {
  try {
    const result = draftSchema.safeParse(JSON.parse(raw ?? 'null'))
    if (result.success && (!result.data.provisional || result.data.provisional.id === routeId)) return result.data
  } catch { /* Unreadable drafts do not prevent opening a route. */ }
  return emptyEditDraft
}

export function setDraftField(draft: RoadmapDraft, model: ReturnType<typeof editModel>, field: EditField, raw: string): RoadmapDraft {
  const original = draft.changes[field.key]?.original ?? field.value
  if (raw === original) return removeDraftFields(draft, [field.key])
  const topicList = field.topicGroup && !draft.topicBases[field.topicGroup] ? model.topicLists.get(field.topicGroup) : undefined
  return {
    ...draft, changes: { ...draft.changes, [field.key]: { original, raw } },
    topicBases: topicList && field.topicGroup ? { ...draft.topicBases, [field.topicGroup]: structuredClone(topicList) } : draft.topicBases,
  }
}

export function removeDraftFields(draft: RoadmapDraft, keys: readonly string[]): RoadmapDraft {
  const changes = { ...draft.changes }
  for (const key of keys) delete changes[key]
  const remaining = Object.keys(changes)
  const topicBases = Object.fromEntries(Object.entries(draft.topicBases).filter(([group]) =>
    remaining.some((key) => key.startsWith(`${group}/`) && key !== `${group}/title`),
  ))
  return { ...draft, changes, topicBases }
}

export class RoadmapEditIssue extends Error {
  constructor(readonly field: string, message: string, readonly conflict = false) { super(message) }
}

export function validateDraft(model: ReturnType<typeof editModel>, draft: RoadmapDraft, keys: readonly string[]) {
  for (const key of keys) {
    const change = draft.changes[key]
    if (!change) continue
    const field = model.fields.get(key)
    if (!field) throw new RoadmapEditIssue(key, '这项内容已不在路线中。', true)
    const value = change.raw.trim()
    if (field.optional && !value) continue
    if (!field.check.safeParse(value).success) {
      throw new RoadmapEditIssue(key, value ? `${field.label}最多 ${field.limit} 字。` : `请填写${field.label}。`)
    }
  }
}

export function applyRoadmapEdits(roadmap: Roadmap, draft: RoadmapDraft, keys: readonly string[]): Roadmap {
  const next = structuredClone(roadmap)
  const model = editModel(next)
  validateDraft(model, draft, keys)
  const checkedTopics = new Set<string>()
  const conflict = (field: EditField) => new RoadmapEditIssue(field.key, `${field.label}在编辑期间已更新，未覆盖现有内容。`, true)
  for (const key of keys) {
    const change = draft.changes[key]
    const field = model.fields.get(key)
    if (!field || !change) continue
    const value = change.raw.trim()
    if (field.topicGroup && !checkedTopics.has(field.topicGroup)) {
      const base = draft.topicBases[field.topicGroup]
      const current = model.topicLists.get(field.topicGroup)
      if (!base || !current) throw conflict(field)
      const applied = base.map((topic, index) => {
        const address = `${field.topicGroup}/${index}`
        return {
          label: keys.includes(`${address}/label`) ? draft.changes[`${address}/label`]?.raw.trim() ?? topic.label : topic.label,
          detail: keys.includes(`${address}/detail`) ? draft.changes[`${address}/detail`]?.raw.trim() ?? topic.detail : topic.detail,
        }
      })
      const actual = JSON.stringify(current)
      if (actual !== JSON.stringify(base) && actual !== JSON.stringify(applied)) throw conflict(field)
      checkedTopics.add(field.topicGroup)
    }
    if (field.value !== change.original && field.value !== value) throw conflict(field)
    field.write(value)
  }
  return next
}
