import { describe, expect, it } from 'vitest'
import { exampleRoadmap } from './fixtures'
import { localCourseLinks } from './localCourses'
import { RoadmapSchema, SavedRoadmapSchema } from './schema'

describe('saved route format', () => {
  it('validates a real route shaped like the map', () => {
    expect(RoadmapSchema.parse(exampleRoadmap)).toEqual(exampleRoadmap)
  })

  it('rejects cyclic and missing prerequisites', () => {
    for (const target of ['html', 'links', 'unknown']) {
      const value = structuredClone(exampleRoadmap)
      value.stages[0].nodes[0].prerequisites = [target]
      expect(RoadmapSchema.safeParse(value).success).toBe(false)
    }
  })

  it('rejects made-up references and unsafe links', () => {
    const value = structuredClone(exampleRoadmap)
    value.stages[0].nodes[0].resources[0].sourceId = 'not-searched'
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
