import { useEffect, useRef, useState } from 'react'
import { requestModuleRevision, type ModuleRevisionInput } from './client'
import { requestRoadmap, type Step } from './generationFlow'
import { checkpointKey, newCheckpoint, restoreCheckpoint, type GenerationCheckpoint } from './generationContracts'
import { DeepSeekKeySchema } from './credentials'
import { previewKey, type ModelPhase, type RoadmapPreview } from './deepSeekStream'
import { addRoadmaps, deleteRoadmap, loadRoadmaps, saveRoadmap, updateRoadmap } from './storage'
import { GenerationError, TopicSchema, type GenerationFailure, type Roadmap, type SavedRoadmap } from './schema'
import { ModelOutputError, type ModelValidationIssue } from './roadmapDiagnostics'

const DRAFT_KEY = 'shiyi.roadmap.draft'
const DEEPSEEK_STORAGE_KEY = 'shiyi.roadmap.deepseek-key'
const REASONING_DISPLAY_LIMIT = 128_000
export type GenerationStage = Step | 'idle' | 'clarifying' | 'saving' | 'error' | 'canceled' | 'complete'
export type GenerationProgress = {
  checkpoint?: GenerationCheckpoint
  volatile?: boolean
  stageIndex?: number
  reasoning?: string
  reasoningTruncated?: boolean
  modelPhase?: ModelPhase
  planningStartedAt?: number
  retry?: { current: number; max: number }
  validation?: { attempts: number; issues: ModelValidationIssue[] }
  preview: Record<string, RoadmapPreview>
  saved?: boolean
  latestId?: string
}

type ProgressChanges = Map<string, { done: boolean }>

function applyProgress(entry: SavedRoadmap, changes: ProgressChanges): SavedRoadmap {
  const completed = new Set(entry.completed)
  for (const [id, { done }] of changes) {
    if (done) completed.add(id)
    else completed.delete(id)
  }
  return { ...entry, completed: [...completed] }
}

function getDraft() {
  try { return sessionStorage.getItem(DRAFT_KEY) ?? '' } catch { return '' }
}

function loadKey() {
  try {
    const key = DeepSeekKeySchema.safeParse(localStorage.getItem(DEEPSEEK_STORAGE_KEY))
    return key.success ? key.data : undefined
  } catch {
    return undefined
  }
}

export function useRoadmaps() {
  const [restored] = useState(restoreCheckpoint)
  const [topic, setTopic] = useState(() => restored?.topic ?? getDraft())
  const [generationTopic, setGenerationTopic] = useState(() => restored?.topic ?? getDraft())
  const [stage, setStage] = useState<GenerationStage>(restored?.profile?.questions.length && !restored.answers ? 'clarifying' : 'idle')
  const [failure, setFailure] = useState<GenerationFailure>('unavailable')
  const [entries, setEntries] = useState<SavedRoadmap[]>([])
  const [loaded, setLoaded] = useState(false)
  const [readError, setReadError] = useState(false)
  const [unsaved, setUnsaved] = useState<string[]>([])
  const [generation, setGeneration] = useState<GenerationProgress>({ preview: {}, checkpoint: restored })
  const [apiKey, setApiKey] = useState(loadKey)
  const active = useRef<AbortController | null>(null)
  const updated = useRef(new Map<string, SavedRoadmap | null>())
  const writes = useRef(Promise.resolve())
  const newUnsaved = useRef(new Set<string>())
  const managed = useRef(new Set<string>())
  const pendingProgress = useRef(new Map<string, ProgressChanges>())

  function setKey(next?: string) {
    try {
      if (next) localStorage.setItem(DEEPSEEK_STORAGE_KEY, next)
      else localStorage.removeItem(DEEPSEEK_STORAGE_KEY)
    } catch {
      return false
    }
    setApiKey(next)
    if (next && stage === 'error' && failure === 'unconfigured') {
      setStage('idle')
    }
    return true
  }

  useEffect(() => {
    function syncKey(event: StorageEvent) {
      if (event.storageArea === localStorage && (event.key === DEEPSEEK_STORAGE_KEY || event.key === null)) setApiKey(loadKey())
    }
    window.addEventListener('storage', syncKey)
    return () => window.removeEventListener('storage', syncKey)
  }, [])

  useEffect(() => {
    let live = true
    void loadRoadmaps().then((saved) => {
      if (live) setEntries((current) => [...current, ...saved.filter(({ id }) => !updated.current.has(id))])
    }).catch(() => { if (live) setReadError(true) }).finally(() => { if (live) setLoaded(true) })
    return () => { live = false }
  }, [])

  function show(entry: SavedRoadmap) {
    updated.current.set(entry.id, entry)
    setEntries((current) => current.some(({ id }) => id === entry.id)
      ? current.map((item) => item.id === entry.id ? entry : item)
      : [entry, ...current])
  }

  function queue<T>(work: () => Promise<T>) {
    const write = writes.current.then(work)
    writes.current = write.then(() => undefined, () => undefined)
    return write
  }

  function markSaved(id: string, saved: boolean) {
    setUnsaved((ids) => saved ? ids.filter((item) => item !== id) : [...new Set([...ids, id])])
  }

  function importEntries(incoming: SavedRoadmap[]) {
    return queue(async () => {
      const added = await addRoadmaps(incoming.filter(({ id }) => !newUnsaved.current.has(id)))
      if (added.length) {
        for (const entry of added) updated.current.set(entry.id, entry)
        const addedIds = new Set(added.map(({ id }) => id))
        setEntries((current) => [...added, ...current.filter(({ id }) => !addedIds.has(id))])
      }
      return { added: added.length, skipped: incoming.length - added.length }
    })
  }

  async function persistNew(entry: SavedRoadmap) {
    let saved = false
    try {
      await queue(() => saveRoadmap(entry))
      saved = true
    } catch {
      newUnsaved.current.add(entry.id)
    }
    show(entry)
    markSaved(entry.id, saved)
    return saved
  }

  function start(target: string, goToGeneration: () => void, checkpoint?: GenerationCheckpoint, answers?: string[]) {
    const input = TopicSchema.safeParse(target)
    if (active.current || !input.success || !apiKey || !navigator.onLine) return
    const controller = new AbortController()
    const state = checkpoint ? structuredClone(checkpoint) : newCheckpoint(input.data)
    if (answers) state.answers = answers
    active.current = controller
    const current = () => active.current === controller && !controller.signal.aborted
    function save(value: GenerationCheckpoint) {
      if (!current()) return
      let volatile = false
      try {
        sessionStorage.setItem(checkpointKey, JSON.stringify(value))
      } catch {
        volatile = true
        try { sessionStorage.removeItem(checkpointKey) } catch { /* memory only */ }
      }
      const snapshot = structuredClone(value)
      setGeneration(previous => ({ ...previous, checkpoint: snapshot, volatile }))
    }
    try { sessionStorage.setItem(DRAFT_KEY, input.data) } catch { /* optional */ }
    setGenerationTopic(input.data)
    setGeneration({ planningStartedAt: Date.now(), preview: {} })
    save(state)
    setStage('analyzing')
    goToGeneration()
    void (async () => {
      try {
        const roadmap = await requestRoadmap({
          key: apiKey, state, signal: controller.signal, save,
          notify(update) {
            if (!current()) return
            if (update.type === 'step') {
              setStage(update.step)
              setGeneration(previous => ({ ...previous, stageIndex: update.stageIndex, retry: undefined,
                modelPhase: undefined, reasoning: undefined, reasoningTruncated: false, preview: {} }))
            } else if (update.type === 'retry') {
              setGeneration(previous => ({ ...previous, preview: {}, reasoning: undefined, reasoningTruncated: false,
                retry: { current: update.retry, max: update.maxRetries } }))
            } else if (update.type === 'model') {
              setGeneration(previous => ({ ...previous, modelPhase: update.phase }))
            } else if (update.type === 'reasoning') {
              setGeneration(previous => {
                if (previous.reasoningTruncated) return previous
                const reasoning = (previous.reasoning ?? '') + update.text
                return { ...previous, reasoning: reasoning.slice(0, REASONING_DISPLAY_LIMIT), reasoningTruncated: reasoning.length > REASONING_DISPLAY_LIMIT }
              })
            } else if (update.type === 'preview') {
              const item = update.preview
              setGeneration(previous => ({ ...previous, preview: { ...previous.preview, [previewKey(item)]: item } }))
            }
          },
        })
        controller.signal.throwIfAborted()
        if (!roadmap) {
          setStage('clarifying')
          return
        }
        const id = crypto.randomUUID()
        setStage('saving')
        const saved = await persistNew({ id, roadmap, topic: input.data, completed: [], createdAt: new Date().toISOString() })
        if (saved) {
          try {
            sessionStorage.removeItem(checkpointKey)
            sessionStorage.removeItem(DRAFT_KEY)
          } catch { /* storage unavailable */ }
        }
        setGeneration(previous => ({ ...previous, preview: {}, saved, latestId: id }))
        setStage('complete')
      } catch (error) {
        const cause = controller.signal.aborted ? controller.signal.reason : error
        setGeneration(previous => ({ ...previous, preview: {},
          validation: cause instanceof ModelOutputError ? { attempts: cause.attempts, issues: cause.issues } : undefined,
        }))
        if (controller.signal.aborted) setStage('canceled')
        else {
          setFailure(cause instanceof GenerationError ? cause.code : 'unavailable')
          setStage('error')
        }
      } finally {
        if (active.current === controller) active.current = null
      }
    })()
  }

  function resume(answers?: string[]) {
    if (generation.checkpoint) start(generationTopic, () => {}, generation.checkpoint, answers)
  }

  function toggle(entry: SavedRoadmap, nodeId: string) {
    const { id } = entry
    if (managed.current.has(id) || updated.current.get(id) === null) return
    const current = updated.current.get(id) ?? entry
    const changes = new Map(pendingProgress.current.get(id))
    changes.set(nodeId, { done: !current.completed.includes(nodeId) })
    pendingProgress.current.set(id, changes)
    show(applyProgress(current, changes))
    void queue(async () => {
      const pending = pendingProgress.current.get(id)
      const committing = new Map([...changes].filter(([node, change]) => pending?.get(node) === change))
      if (!committing.size) return
      try {
        const saved = await updateRoadmap(id, (stored) => applyProgress(stored, committing), newUnsaved.current.has(id) ? current : undefined)
        newUnsaved.current.delete(id)
        const latest = pendingProgress.current.get(id)
        for (const [node, change] of committing) {
          if (latest?.get(node) === change) latest.delete(node)
        }
        if (latest?.size) return
        pendingProgress.current.delete(id)
        show(saved)
        markSaved(id, true)
      } catch {
        if (pendingProgress.current.get(id) === changes) markSaved(id, false)
      }
    })
  }

  async function manage(id: string, action: () => Promise<void>) {
    if (managed.current.has(id) || updated.current.get(id) === null) return false
    managed.current.add(id)
    try {
      await queue(action)
      pendingProgress.current.delete(id)
      newUnsaved.current.delete(id)
      markSaved(id, true)
      return true
    } catch {
      return false
    } finally {
      managed.current.delete(id)
    }
  }

  function edit(entry: SavedRoadmap, change: (roadmap: Roadmap) => Roadmap) {
    const { id } = entry
    return manage(id, async () => {
      const changes = pendingProgress.current.get(id)
      const fallback = newUnsaved.current.has(id) ? updated.current.get(id) ?? entry : undefined
      const saved = await updateRoadmap(id, (stored) => ({
        ...(changes ? applyProgress(stored, changes) : stored),
        roadmap: change(stored.roadmap),
      }), fallback)
      show(saved)
      setGeneration((current) => current.latestId === id && current.saved === false ? { ...current, saved: true } : current)
    })
  }

  function remove(id: string) {
    return manage(id, async () => {
      await deleteRoadmap(id)
      updated.current.set(id, null)
      setEntries((current) => current.filter((entry) => entry.id !== id))
      setGeneration((current) => current.latestId === id ? { preview: {} } : current)
    })
  }

  const latestId = generation.latestId
  function revise(entry: SavedRoadmap, input: ModuleRevisionInput, signal: AbortSignal, onPhase: (phase: ModelPhase) => void) {
    return requestModuleRevision(apiKey ?? '', entry.roadmap, input, signal, onPhase)
  }
  return {
    topic, setTopic, generationTopic, stage: stage === 'complete' && !latestId ? 'idle' as const : stage, failure, loaded, readError, unsaved, latestId,
    entries: [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    isProvisional: (id: string) => newUnsaved.current.has(id),
    generation, resume, hasKey: Boolean(apiKey), setKey, start, toggle, edit, remove, importEntries, revise,
    cancel: () => active.current?.abort(),
  }
}
