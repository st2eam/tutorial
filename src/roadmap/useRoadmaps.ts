import { useEffect, useRef, useState } from 'react'
import { requestRoadmap, RoadmapRequestError } from './client'
import { loadRoadmaps, saveRoadmap } from './storage'
import { TopicSchema, type GenerationFailure, type SavedRoadmap } from './schema'

const DRAFT_KEY = 'shiyi.roadmap.draft'
const LOCAL_SITE = window.location.hostname === '127.0.0.1' && (import.meta.env.DEV || import.meta.env.MODE === 'local-preview')
export type GenerationStage = 'idle' | 'connecting' | 'searching' | 'planning' | 'saving' | 'error' | 'canceled' | 'complete'

function getDraft() {
  try { return sessionStorage.getItem(DRAFT_KEY) ?? '' } catch { return '' }
}

export function useRoadmaps() {
  const [topic, setTopic] = useState(getDraft)
  const [generationTopic, setGenerationTopic] = useState(getDraft)
  const [stage, setStage] = useState<GenerationStage>('idle')
  const [failure, setFailure] = useState<GenerationFailure>('unavailable')
  const [entries, setEntries] = useState<SavedRoadmap[]>([])
  const [loaded, setLoaded] = useState(false)
  const [readError, setReadError] = useState(false)
  const [unsaved, setUnsaved] = useState<string[]>([])
  const [latestId, setLatestId] = useState<string>()
  const active = useRef<AbortController | null>(null)
  const updated = useRef(new Map<string, SavedRoadmap>())
  const writes = useRef(Promise.resolve())

  useEffect(() => {
    let live = true
    void loadRoadmaps().then((saved) => {
      if (live) setEntries((current) => [...current, ...saved.filter(({ id }) => !updated.current.has(id))])
    }).catch(() => { if (live) setReadError(true) }).finally(() => { if (live) setLoaded(true) })
    return () => { live = false }
  }, [])

  async function persist(entry: SavedRoadmap) {
    updated.current.set(entry.id, entry)
    setEntries((current) => current.some(({ id }) => id === entry.id)
      ? current.map((item) => item.id === entry.id ? entry : item)
      : [entry, ...current])
    const write = writes.current.then(() => saveRoadmap(entry))
    writes.current = write.catch(() => undefined)
    let saved = true
    try { await write } catch { saved = false }
    if (updated.current.get(entry.id) === entry) {
      setUnsaved((ids) => saved ? ids.filter((id) => id !== entry.id) : [...new Set([...ids, entry.id])])
    }
  }

  function start(target: string, goToGeneration: () => void, onComplete: (id: string) => void) {
    const input = TopicSchema.safeParse(target)
    if (active.current || !input.success || !LOCAL_SITE || !navigator.onLine) return
    const controller = new AbortController()
    active.current = controller
    try { sessionStorage.setItem(DRAFT_KEY, input.data) } catch { /* Draft persistence is optional. */ }
    setLatestId(undefined)
    setGenerationTopic(input.data)
    setStage('connecting')
    goToGeneration()
    void (async () => {
      try {
        const roadmap = await requestRoadmap(input.data, controller.signal, setStage)
        controller.signal.throwIfAborted()
        const id = crypto.randomUUID()
        setStage('saving')
        await persist({ id, roadmap, topic: input.data, completed: [], createdAt: new Date().toISOString() })
        try { sessionStorage.removeItem(DRAFT_KEY) } catch { /* The result is not stored in sessionStorage. */ }
        setLatestId(id)
        setStage('complete')
        onComplete(id)
      } catch (error) {
        if (controller.signal.aborted) {
          setStage('canceled')
        } else {
          setFailure(error instanceof RoadmapRequestError ? error.code : 'unavailable')
          setStage('error')
        }
      } finally {
        if (active.current === controller) active.current = null
      }
    })()
  }

  function toggle(entry: SavedRoadmap, nodeId: string) {
    const current = updated.current.get(entry.id) ?? entry
    const completed = current.completed.includes(nodeId) ? current.completed.filter((id) => id !== nodeId) : [...current.completed, nodeId]
    void persist({ ...current, completed })
  }

  return {
    topic, setTopic, generationTopic, stage, failure, loaded, readError, unsaved, latestId,
    entries: [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    enabled: LOCAL_SITE, start, toggle,
    cancel: () => active.current?.abort(),
  }
}
