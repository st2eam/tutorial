export type RoadmapLinks = {
  overview: string
  level: (id: string, number: number) => string
}

export const exampleLinks: RoadmapLinks = {
  overview: '#/example',
  level: (_id, number) => `#/example-level/${number}`,
}

export function savedRoadmapLinks(id: string): RoadmapLinks {
  const overview = `#/roadmap/${encodeURIComponent(id)}`
  return { overview, level: (levelId) => `${overview}/level/${encodeURIComponent(levelId)}` }
}

export function scrollToRoadmapSection(id: string) {
  document.getElementById(id)?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })
}
