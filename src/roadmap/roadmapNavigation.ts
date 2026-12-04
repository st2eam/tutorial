import type { MouseEvent } from 'react'

export type SettingsSource = 'home' | 'generate'

export function settingsLink(from: SettingsSource) {
  return `#/settings?from=${from}`
}

export function openSettings(from: SettingsSource, event?: MouseEvent<HTMLAnchorElement>) {
  if (event?.metaKey || event?.ctrlKey || event?.altKey || event?.shiftKey) return
  event?.preventDefault()
  if (window.location.hash === settingsLink(from)) return
  window.location.hash = settingsLink(from)
  window.history.replaceState({ ...window.history.state, shiyiSettingsSource: from }, '')
}

export type RoadmapLinks = {
  overview: string
  level: (id: string, number: number) => string
}

export const exampleLinks: RoadmapLinks = {
  overview: '#/example',
  level: (_id, number) => `#/example-level/${number}`,
}

export function savedRoadmapLinks(id: string) {
  const overview = `#/roadmap/${encodeURIComponent(id)}`
  return {
    overview,
    level: (levelId: string, _number?: number) => `${overview}/level/${encodeURIComponent(levelId)}`,
    edit: (levelId?: string) => `${overview}/edit${levelId ? `?level=${encodeURIComponent(levelId)}` : ''}`,
  }
}

export function scrollToRoadmapSection(id: string) {
  document.getElementById(id)?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })
}
