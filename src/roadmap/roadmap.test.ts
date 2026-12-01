import { describe, expect, it, vi } from 'vitest'
import { readGenerationStream } from './client'
import { exampleRoadmap } from './fixtures'
import { localCourseLinks } from './localCourses'
import { RoadmapSchema, SavedRoadmapSchema } from './schema'

function stream(chunks: string[]) {
  return new ReadableStream<Uint8Array>({ start(controller) {
    const encoder = new TextEncoder()
    for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
    controller.close()
  } })
}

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

describe('generation event stream', () => {
  const searching = '{"type":"searching"}\n'
  const planning = '{"type":"planning"}\n'
  const completion = JSON.stringify({ type: 'complete', roadmap: exampleRoadmap }) + '\n'

  it('handles partial chunks and only returns a validated synthesis', async () => {
    const onPhase = vi.fn()
    await expect(readGenerationStream(stream([searching.slice(0, 10), searching.slice(10) + planning + completion.slice(0, 123), completion.slice(123)]), onPhase)).resolves.toEqual(exampleRoadmap)
    expect(onPhase.mock.calls).toEqual([['searching'], ['planning']])
  })

  it('rejects no-search completion, invalid data and interrupted streams', async () => {
    await expect(readGenerationStream(stream([completion]), vi.fn())).rejects.toMatchObject({ code: 'invalid_result' })
    await expect(readGenerationStream(stream([searching, planning, '{"type":"complete","roadmap":{}}\n']), vi.fn())).rejects.toMatchObject({ code: 'invalid_result' })
    await expect(readGenerationStream(stream([searching, planning]), vi.fn())).rejects.toMatchObject({ code: 'unavailable' })
  })
})
