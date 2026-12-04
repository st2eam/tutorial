import { describe, expect, it } from 'vitest'
import { exampleRoadmap, legacyRoadmap } from './fixtures'
import {
  applyRoadmapEdits, emptyEditDraft, parseEditDraft, removeDraftFields, roadmapEditModel,
  setDraftField, validateDraft, type RoadmapDraft,
} from './roadmapEditDraft'
import { SavedRoadmapSchema, StoredRoadmapSchema, type Roadmap } from './schema'
import { createRoadmapDraftStore } from './useRoadmapEditDraft'

const routeId = '31a5dbf7-474a-4b55-b78b-792a5345ae6b'
const savedFields = { id: routeId, topic: '学习网页开发', createdAt: '2025-01-02T03:04:05.000Z', completed: ['html'] }
const exercise = 'level/html/exercise'
const moduleKey = 'level/html/module/learning'
const topicLabel = `${moduleKey}/0/label`
const topicDetail = `${moduleKey}/0/detail`

function change(values: Record<string, string>, roadmap: Roadmap = exampleRoadmap) {
  const model = roadmapEditModel(roadmap)
  return Object.entries(values).reduce((draft, [key, value]) => setDraftField(draft, model, model.fields.get(key)!, value), emptyEditDraft)
}

function storage() {
  const data = new Map<string, string>()
  let blocked = false
  const store = () => ({
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { if (blocked) throw Error('quota'); data.set(key, value) },
    removeItem: (key: string) => { if (blocked) throw Error('blocked'); data.delete(key) },
  })
  return { store, data, block: () => { blocked = true }, allow: () => { blocked = false } }
}

describe('manual roadmap edit batches', () => {
  it('applies route, stage, level and module changes together while preserving IDs and progress', () => {
    const draft = change({ 'route/title': '我的个人网站', 'stage/build/title': '完成作品', [exercise]: '写一段介绍。',
      'level/css/outcome': '写出适应两种屏幕的页面。', 'level/responsive/review': '用键盘复查', [`${moduleKey}/title`]: '阅读 HTML',
      [topicLabel]: '阅读源代码', [topicDetail]: '写下三个标签的用途。' })
    const concurrent = structuredClone(exampleRoadmap)
    concurrent.goal = '我已在另一处修改目标。'
    const roadmap = applyRoadmapEdits(concurrent, draft, Object.keys(draft.changes))
    const entry = SavedRoadmapSchema.parse({ ...savedFields, completed: ['html', 'links'], roadmap })
    expect(entry.completed).toEqual(['html', 'links'])
    expect(entry.roadmap).toMatchObject({ title: '我的个人网站', goal: concurrent.goal, sources: concurrent.sources })
    const [first, second] = entry.roadmap.stages
    expect(first.levels[0]).toMatchObject({ id: 'html', exercise: '写一段介绍。', resources: concurrent.stages[0].levels[0].resources,
      modules: [{ id: 'learning', title: '阅读 HTML', topics: [{ label: '阅读源代码', detail: '写下三个标签的用途。' }] }] })
    expect(first.levels[2]).toMatchObject({ id: 'css', outcome: draft.changes['level/css/outcome'].raw, prerequisites: ['html'] })
    expect(second).toMatchObject({ id: 'build', title: '完成作品', levels: [{ id: 'responsive', review: '用键盘复查' }, { id: 'grid' }] })
    expect(applyRoadmapEdits(roadmap, draft, Object.keys(draft.changes))).toEqual(roadmap)
  })

  it('saves only a single inline field and keeps unrelated draft entries', () => {
    const draft = change({ [exercise]: '  写三个段落。  ', 'route/title': '', [topicLabel]: '阅读源代码' })
    const result = applyRoadmapEdits(exampleRoadmap, draft, [exercise])
    expect(result.stages[0].levels[0].exercise).toBe('写三个段落。')
    expect(result.title).toBe(exampleRoadmap.title)
    const remaining = removeDraftFields(draft, [exercise])
    expect(Object.keys(remaining.changes)).toEqual(['route/title', topicLabel])
    expect(Object.keys(remaining.topicBases)).toEqual([moduleKey])
    expect(removeDraftFields(remaining, [topicLabel]).topicBases).toEqual({})
    expect(() => validateDraft(roadmapEditModel(result), remaining, Object.keys(remaining.changes))).toThrow('请填写路线名称')
  })

  it('adds or clears optional practice fields on a migrated route without any modules', () => {
    const { roadmap } = StoredRoadmapSchema.parse({ ...savedFields, roadmap: legacyRoadmap })
    delete roadmap.stages[0].levels[0].exercise
    const draft = change({ [exercise]: '写一行自我介绍。', 'level/html/review': '   ' }, roadmap)
    const updated = applyRoadmapEdits(roadmap, draft, Object.keys(draft.changes))
    const entry = SavedRoadmapSchema.parse({ ...savedFields, roadmap: updated })
    const level = entry.roadmap.stages[0].levels[0]
    expect(level.exercise).toBe('写一行自我介绍。')
    expect(level.modules).toEqual([])
    expect(level).not.toHaveProperty('review')
  })

  it('aborts the whole batch for a stale field, missing target, or rewritten topic list', () => {
    const draft = change({ 'route/title': '我的路线', [exercise]: '写一行。', [topicDetail]: '自己先动手尝试。' })
    const keys = Object.keys(draft.changes)
    const changed = structuredClone(exampleRoadmap)
    changed.stages[0].levels[0].exercise = '另一个页面修改了这项练习。'
    expect(() => applyRoadmapEdits(changed, draft, keys)).toThrow('练习在编辑期间已更新')
    expect(changed.title).toBe(exampleRoadmap.title)
    const ai = structuredClone(exampleRoadmap)
    ai.stages[0].levels[0].modules[0].topics.unshift({ label: '新主题', detail: '由 AI 新增的内容。' })
    expect(() => applyRoadmapEdits(ai, draft, keys)).toThrow('主题 1 内容在编辑期间已更新')
    const missing = structuredClone(exampleRoadmap)
    missing.stages[0].levels[0].modules = []
    expect(() => applyRoadmapEdits(missing, draft, keys)).toThrow('这项内容已不在路线中')
  })
})

describe('recoverable roadmap drafts', () => {
  it('preserves raw inputs across sessions and isolates routes and versions', () => {
    const local = storage()
    const store = createRoadmapDraftStore(local.store)
    const draft = change({ 'route/title': ' ', [topicLabel]: ' 编辑中 ' })
    store.update(routeId, () => draft)
    expect(createRoadmapDraftStore(local.store).get(routeId).draft).toEqual(draft)
    expect(store.get('different').draft).toEqual(emptyEditDraft)
    expect(parseEditDraft('{broken', routeId)).toEqual(emptyEditDraft)
    expect(parseEditDraft(JSON.stringify({ ...draft, version: 2 }), routeId)).toEqual(emptyEditDraft)
    expect(parseEditDraft(JSON.stringify({ ...draft, changes: { 'route/stages': { original: '', raw: '' } } }), routeId)).toEqual(emptyEditDraft)
    const provisional: RoadmapDraft = { ...draft, provisional: { ...savedFields, roadmap: exampleRoadmap } }
    expect(parseEditDraft(JSON.stringify(provisional), routeId)).toEqual(provisional)
    expect(parseEditDraft(JSON.stringify(provisional), 'different')).toEqual(emptyEditDraft)
  })

  it('keeps memory input when storage fails and does not overwrite a sibling tab', () => {
    const local = storage()
    const first = createRoadmapDraftStore(local.store)
    const second = createRoadmapDraftStore(local.store)
    local.block()
    const initial = change({ [exercise]: '我的草稿' })
    expect(first.update(routeId, () => initial).status).toBe('unavailable')
    expect(first.atRisk()).toBe(true)
    local.allow()
    expect(first.update(routeId, (draft) => draft).draft).toBe(initial)
    expect(first.atRisk()).toBe(false)
    const another = change({ 'route/title': '另一个标签页的草稿' })
    second.update(routeId, () => another)
    first.refresh(null)
    expect(first.get(routeId)).toMatchObject({ status: 'collision', draft: initial })
    expect(first.update(routeId, () => change({ [exercise]: '保留我的第二次编辑' })).status).toBe('collision')
    expect(createRoadmapDraftStore(local.store).get(routeId).draft).toEqual(another)
  })
})
