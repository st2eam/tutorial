import { describe, expect, it } from 'vitest'
import { exampleStages } from './exampleRoadmap'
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
})
