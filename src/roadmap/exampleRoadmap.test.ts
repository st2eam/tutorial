import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { RoadmapOverview } from './ExampleRoadmapPage'
import { RoadmapLevelPage } from './ExampleLevelZero'
import { exampleStages, featuredRoadmap } from './exampleRoadmap'
import { exampleLinks, savedRoadmapLinks } from './roadmapNavigation'
import { RoadmapSchema } from './schema'
import { levelZeroModules } from './levelZeroData'
import { otherLevelData } from './otherLevelData'

describe('拾艺示例路线', () => {
  it('提供顺序完整的 16 级及对应的学习内容', () => {
    const levels = exampleStages.flatMap(({ levels }) => levels)
    expect(levels.map(({ number }) => number)).toEqual(Array.from({ length: 16 }, (_, index) => index))
    expect(levelZeroModules).toHaveLength(8)
    for (let number = 1; number < 16; number++) {
      expect(otherLevelData[number].length).toBeGreaterThan(0)
      expect(otherLevelData[number].every(module => module.topics.length > 0)).toBe(true)
    }
  })

  it('normalizes all authored content into the same v2 format', () => {
    const route = RoadmapSchema.parse(featuredRoadmap)
    expect(route.stages).toHaveLength(7)
    const levels = route.stages.flatMap(({ levels }) => levels)
    expect(levels).toHaveLength(16)
    levels.forEach((level, number) => {
      expect(level.id).toBe(`level-${number}`)
      const modules = number === 0 ? levelZeroModules : otherLevelData[number]
      expect(level.modules.map(({ title, topics }) => ({ title, topics }))).toEqual(
        modules.map(({ title, topics }) => ({ title, topics: topics.map(({ label, detail }) => ({ label, detail })) })),
      )
    })
  })

  it('shares overview and level markup independently of the linked route', () => {
    const withoutLinks = (html: string) => html.replace(/ href="[^"]*"/g, '')
    const links = savedRoadmapLinks('saved')
    const overview = (links: typeof exampleLinks) => renderToStaticMarkup(createElement(RoadmapOverview, { roadmap: featuredRoadmap, links }))
    const detail = (links: typeof exampleLinks) => renderToStaticMarkup(createElement(RoadmapLevelPage, { roadmap: featuredRoadmap, links, levelId: 'level-0', online: true }))
    expect(withoutLinks(overview(links))).toBe(withoutLinks(overview(exampleLinks)))
    expect(withoutLinks(detail(links))).toBe(withoutLinks(detail(exampleLinks)))
    expect(overview(links)).toContain('#/roadmap/saved/level/level-15')
    expect(detail(links)).toContain('#/roadmap/saved/level/level-1')
  })
})
