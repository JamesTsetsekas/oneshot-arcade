import type { Hero } from './session.ts'

export type Settings = { volume: number; reduced: boolean; numbers: boolean }
export const defaults: Settings = { volume: .55, reduced: false, numbers: true }
export type Save = { version: 1; timestamp: string; hero: Hero; settings: Settings }
type Entry = { payload: string; checksum: string }
const dbName = 'ashfall-covenant'
export function checksum(s: string) {
  let hash = 0x811c9dc5
  for (let i = 0; i < s.length; i++) hash = Math.imul(hash ^ s.charCodeAt(i), 0x01000193)
  return (hash >>> 0).toString(16).padStart(8, '0')
}
export function unpack(entry: Entry | undefined): Save | null {
  if (!entry || checksum(entry.payload) !== entry.checksum) return null
  try {
    const save = JSON.parse(entry.payload) as Save
    if (save.version !== 1 || !['cinder', 'veil'].includes(save.hero.calling) || !Number.isInteger(save.hero.seed)
      || !Array.isArray(save.hero.inventory) || !Array.isArray(save.hero.cleared) || !save.hero.drops || !save.hero.equipment) return null
    return save
  } catch { return null }
}
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('slots')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
    request.onblocked = () => reject(Error('The save database is open in another tab.'))
  })
}
export async function loadSave() {
  const db = await open()
  return new Promise<{ save: Save | null; recovered: boolean; damaged: boolean }>((resolve, reject) => {
    const tx = db.transaction('slots')
    const store = tx.objectStore('slots')
    const current = store.get('current')
    const previous = store.get('backup')
    tx.oncomplete = () => {
      const save = unpack(current.result)
      const backup = unpack(previous.result)
      resolve({ save: save ?? backup, recovered: !save && !!backup, damaged: !!current.result && !save && !backup })
      db.close()
    }
    tx.onerror = () => { db.close(); reject(tx.error) }
  })
}
export async function writeSave(hero: Hero, settings: Settings) {
  const save: Save = { version: 1, timestamp: new Date().toISOString(), hero: structuredClone(hero), settings: { ...settings } }
  const payload = JSON.stringify(save)
  const db = await open()
  return new Promise<Save>((resolve, reject) => {
    const tx = db.transaction('slots', 'readwrite')
    const store = tx.objectStore('slots')
    const old = store.get('current')
    old.onsuccess = () => {
      if (unpack(old.result) && old.result.payload !== payload) store.put(old.result, 'backup')
      store.put({ payload, checksum: checksum(payload) }, 'current')
    }
    tx.oncomplete = () => { db.close(); resolve(save) }
    tx.onabort = () => { db.close(); reject(tx.error) }
  })
}

