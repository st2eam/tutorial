import { SavedRoadmapSchema, StoredRoadmapSchema, type SavedRoadmap } from './schema'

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
    const result = StoredRoadmapSchema.safeParse(entry)
    return result.success ? [result.data] : []
  })
}

export async function saveRoadmap(entry: SavedRoadmap): Promise<void> {
  await transaction('readwrite', (store) => store.put(SavedRoadmapSchema.parse(entry)))
}

export async function addRoadmaps(entries: SavedRoadmap[]): Promise<SavedRoadmap[]> {
  const added: SavedRoadmap[] = []
  const validated = entries.map((entry) => SavedRoadmapSchema.parse(entry))
  await transaction('readwrite', (store) => {
    const lookup = store.getAllKeys()
    lookup.onsuccess = () => {
      const ids = new Set(lookup.result)
      for (const entry of validated) {
        if (ids.has(entry.id)) continue
        ids.add(entry.id)
        store.add(entry)
        added.push(entry)
      }
    }
    return lookup
  })
  return added
}

export async function updateRoadmap(
  id: string,
  change: (entry: SavedRoadmap) => SavedRoadmap,
  fallback?: SavedRoadmap,
): Promise<SavedRoadmap> {
  const database = await openDatabase()
  try {
    return await new Promise<SavedRoadmap>((resolve, reject) => {
      const tx = database.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      const lookup = store.get(id)
      let saved: SavedRoadmap
      let error: unknown
      lookup.onsuccess = () => {
        try {
          const previous = StoredRoadmapSchema.parse(lookup.result ?? fallback)
          saved = SavedRoadmapSchema.parse(change(previous))
          store.put(saved)
        } catch (cause) {
          error = cause
          tx.abort()
        }
      }
      tx.oncomplete = () => resolve(saved)
      tx.onabort = () => reject(error ?? tx.error)
    })
  } finally {
    database.close()
  }
}

export async function deleteRoadmap(id: string): Promise<void> {
  await transaction('readwrite', (store) => store.delete(id))
}
