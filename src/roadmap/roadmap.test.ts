import { describe, expect, it } from 'vitest'
import { exampleRoadmap, legacyRoadmap } from './fixtures'
import { localCourseLinks } from './localCourses'
import { RoadmapDraftSchema, RoadmapSchema, SavedRoadmapSchema, StoredRoadmapSchema } from './schema'

describe('saved route format', () => {
  it('validates a real route shaped like the map', () => {
    expect(RoadmapSchema.parse(exampleRoadmap)).toEqual(exampleRoadmap)
  })

  it('requires nested modules and topics in model output and rejects presentation fields', () => {
    const { sources: _sources, version: _version, ...draft } = structuredClone(exampleRoadmap)
    expect(RoadmapDraftSchema.parse(draft)).toEqual(draft)
    const [level] = draft.stages[0].levels
    for (const badLevel of [
      { ...level, modules: undefined },
      { ...level, modules: [] },
      { ...level, modules: [{ ...level.modules[0], topics: [] }] },
      { ...level, modules: [{ ...level.modules[0], topics: [{ label: '试验', detail: 1 }] }] },
      { ...level, color: '#ff0000', icon: 'book' },
      { ...level, resources: [] },
    ]) {
      const invalid = { ...draft, stages: [{ ...draft.stages[0], levels: [badLevel] }, draft.stages[1]] }
      expect(RoadmapDraftSchema.safeParse(invalid).success).toBe(false)
    }
  })

  it('rejects duplicate module IDs, even in a structurally valid level', () => {
    const route = structuredClone(exampleRoadmap)
    const modules = route.stages[0].levels[0].modules
    modules.push({ ...modules[0], title: '同 ID 的模块' })
    expect(RoadmapSchema.safeParse(route).success).toBe(false)
  })

  it('normalizes v1 records without losing metadata, level IDs, exercises or completion', () => {
    const record = { id: crypto.randomUUID(), topic: '学习 HTML', createdAt: new Date().toISOString(), roadmap: legacyRoadmap, completed: ['html'] }
    const updated = StoredRoadmapSchema.parse(record)
    expect(updated).toMatchObject({ id: record.id, topic: record.topic, createdAt: record.createdAt, completed: ['html'] })
    expect(updated.roadmap).toMatchObject({ version: 2, title: legacyRoadmap.title, goal: legacyRoadmap.goal, sources: legacyRoadmap.sources })
    expect(updated.roadmap.stages[0]).not.toHaveProperty('nodes')
    expect(updated.roadmap.stages.flatMap(({ levels }) => levels)).toEqual(
      legacyRoadmap.stages.flatMap(({ nodes }) => nodes.map((node) => ({ ...node, modules: [] }))),
    )
    expect(SavedRoadmapSchema.parse({ ...updated, completed: ['html', 'links'] }).completed).toEqual(['html', 'links'])
    expect(StoredRoadmapSchema.safeParse({ ...record, completed: ['unknown'] }).success).toBe(false)
  })

  it('rejects cyclic and missing prerequisites', () => {
    for (const target of ['html', 'links', 'unknown']) {
      const value = structuredClone(exampleRoadmap)
      value.stages[0].levels[0].prerequisites = [target]
      expect(RoadmapSchema.safeParse(value).success).toBe(false)
    }
  })

  it('rejects made-up references and unsafe links', () => {
    const value = structuredClone(exampleRoadmap)
    value.stages[0].levels[0].resources[0].sourceId = 'not-searched'
    expect(RoadmapSchema.safeParse(value).success).toBe(false)
    for (const url of ['javascript:alert(1)', 'https://127.0.0.1/help', 'http://2130706433/help', 'http://guide.localhost/help']) {
      const unsafe = structuredClone(exampleRoadmap)
      unsafe.sources[0].url = url
      expect(RoadmapSchema.safeParse(unsafe).success).toBe(false)
    }
  })

  it('rejects completion IDs outside the route', () => {
    const record = { id: crypto.randomUUID(), topic: '学习 HTML', createdAt: new Date().toISOString(), roadmap: exampleRoadmap, completed: ['html'] }
    expect(SavedRoadmapSchema.safeParse(record).success).toBe(true)
    expect(SavedRoadmapSchema.safeParse({ ...record, completed: ['unrelated'] }).success).toBe(false)
  })

  it('reuses only known local course links', () => {
    expect(localCourseLinks('尤克里里指弹天空之城').map(({ href }) => href)).toEqual(['#/song/castle-in-the-sky', '#/workshop/original-fingerstyle-practice'])
    expect(localCourseLinks('半音阶口琴').map(({ href }) => href)).toEqual(['#/guided-course/chromatic-harmonica-castle-in-the-sky'])
    expect(localCourseLinks('学前端')).toEqual([])
  })
})
