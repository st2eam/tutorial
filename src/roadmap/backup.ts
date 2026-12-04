import { z } from 'zod'
import { StoredRoadmapSchema, type SavedRoadmap } from './schema'

const backupFormat = 'shiyi-roadmaps'
const backupVersion = 1
const BackupSchema = z.strictObject({
  format: z.literal(backupFormat),
  version: z.literal(backupVersion),
  roadmaps: z.array(StoredRoadmapSchema).min(1),
})

export function serializeRoadmapBackup(entries: SavedRoadmap[]) {
  return JSON.stringify({ format: backupFormat, version: backupVersion, roadmaps: entries }, null, 2)
}

export function parseRoadmapBackup(text: string): SavedRoadmap[] | undefined {
  let data: unknown
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return undefined
  }
  const backup = BackupSchema.safeParse(data)
  if (backup.success) return backup.data.roadmaps
  const single = StoredRoadmapSchema.safeParse(data)
  return single.success ? [single.data] : undefined
}

function downloadJson(json: string, filename: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  try {
    link.click()
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

export function downloadRoadmap(entry: SavedRoadmap) {
  downloadJson(JSON.stringify(entry, null, 2), `shiyi-roadmap-${entry.id}.json`)
}

export function downloadRoadmaps(entries: SavedRoadmap[]) {
  downloadJson(serializeRoadmapBackup(entries), 'shiyi-roadmaps.json')
}
