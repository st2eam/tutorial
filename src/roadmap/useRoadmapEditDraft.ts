import { useEffect, useState, useSyncExternalStore } from 'react'
import { emptyEditDraft, parseEditDraft, type RoadmapDraft } from './roadmapEditDraft'

const prefix = 'shiyi.roadmap.editor:'
type DraftSnapshot = { draft: RoadmapDraft; raw: string | null; status: 'stored' | 'unavailable' | 'collision' }
const emptySnapshot: DraftSnapshot = { draft: emptyEditDraft, raw: null, status: 'stored' }
const hasDraft = (draft: RoadmapDraft) => Boolean(draft.provisional || Object.keys(draft.changes).length)

export function createRoadmapDraftStore(storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  const snapshots = new Map<string, DraftSnapshot>()
  const listeners = new Set<() => void>()
  function read(id: string): DraftSnapshot {
    try {
      const raw = storage().getItem(`${prefix}${id}`)
      return { raw, draft: parseEditDraft(raw, id), status: 'stored' }
    } catch {
      return { ...emptySnapshot, status: 'unavailable' }
    }
  }
  function get(id?: string) {
    if (!id) return emptySnapshot
    let snapshot = snapshots.get(id)
    if (!snapshot) { snapshot = read(id); snapshots.set(id, snapshot) }
    return snapshot
  }
  function publish(id: string, next: DraftSnapshot) {
    snapshots.set(id, next)
    listeners.forEach((listener) => listener())
    return next
  }
  function update(id: string, change: (draft: RoadmapDraft) => RoadmapDraft) {
    const current = get(id)
    const draft = change(current.draft)
    if (draft === current.draft && current.status === 'stored') return current
    try {
      const local = storage()
      const key = `${prefix}${id}`
      if (local.getItem(key) !== current.raw) {
        // A sibling tab owns the newer persisted copy. Keep this tab's input
        // in memory, rather than replacing the other copy or this form.
        return publish(id, hasDraft(draft) ? { ...current, draft, status: 'collision' } : read(id))
      }
      const raw = hasDraft(draft) ? JSON.stringify(draft) : null
      if (raw === null) local.removeItem(key)
      else local.setItem(key, raw)
      return publish(id, { draft, raw, status: 'stored' })
    } catch {
      return publish(id, { ...current, draft, status: 'unavailable' })
    }
  }
  function refresh(key: string | null) {
    for (const [id, current] of snapshots) {
      if (key !== null && key !== `${prefix}${id}`) continue
      const latest = read(id)
      if (latest.status !== 'stored') continue
      if (current.raw === latest.raw) continue
      publish(id, hasDraft(current.draft) ? { ...current, status: 'collision' } : latest)
    }
  }
  return {
    get, update, refresh,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    atRisk: () => [...snapshots.values()].some(({ draft, status }) => status !== 'stored' && hasDraft(draft)),
  }
}

export type RoadmapDraftStore = ReturnType<typeof createRoadmapDraftStore>

export function useRoadmapDraftStore() {
  const [store] = useState(() => createRoadmapDraftStore(() => window.localStorage))
  useEffect(() => {
    function storageChanged(event: StorageEvent) { store.refresh(event.key) }
    function beforeUnload(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true }
    function syncGuard() {
      window.removeEventListener('beforeunload', beforeUnload)
      if (store.atRisk()) window.addEventListener('beforeunload', beforeUnload)
    }
    const unsubscribe = store.subscribe(syncGuard)
    syncGuard()
    window.addEventListener('storage', storageChanged)
    return () => {
      unsubscribe()
      window.removeEventListener('beforeunload', beforeUnload)
      window.removeEventListener('storage', storageChanged)
    }
  }, [store])
  return store
}

export function useRoadmapDraft(store: RoadmapDraftStore, id?: string) {
  return useSyncExternalStore(store.subscribe, () => store.get(id), () => emptySnapshot)
}
