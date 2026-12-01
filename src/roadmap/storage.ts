import { SavedRoadmapSchema, type SavedRoadmap } from './schema'

const STORE = 'roadmaps'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let blocked = false
    const request = indexedDB.open('shiyi-roadmaps', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => {
      const database = request.result
      if (blocked) return database.close()
      database.onversionchange = () => database.close()
      resolve(database)
    }
    request.onblocked = () => {
      blocked = true
      reject(new Error('Roadmap database is blocked'))
    }
    request.onerror = () => reject(request.error)
  })
}

async function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = database.transaction(STORE, mode)
      const request = run(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = () => reject(tx.error ?? request.error)
    })
  } finally {
    database.close()
  }
}

export async function loadRoadmaps(): Promise<SavedRoadmap[]> {
  const entries: unknown[] = await transaction('readonly', (store) => store.getAll())
  return entries.flatMap((entry) => {
    const result = SavedRoadmapSchema.safeParse(entry)
    return result.success ? [result.data] : []
  })
}

export async function saveRoadmap(entry: SavedRoadmap): Promise<void> {
  await transaction('readwrite', (store) => store.put(SavedRoadmapSchema.parse(entry)))
}

export function downloadRoadmap(entry: SavedRoadmap) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `shiyi-roadmap-${entry.id}.json`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
