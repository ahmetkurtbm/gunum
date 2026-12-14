import { useSyncExternalStore } from 'react'
import { getState, setState, type Job } from './store'

/* Kendi Google hesabındaki Apps Script arka ucu (backend/Code.gs). */

export type Mail = { id: string; from: string; subject: string; at: number; unread: boolean; important: boolean }

export const isScriptUrl = (u: string) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)

export function hasRemote(): boolean {
  const r = getState().settings.remote
  return isScriptUrl(r.url) && r.key.length > 0
}

/** Anahtar adrese değil gövdeye yazılır; text/plain olduğu için tarayıcı ön istek göndermez. */
export async function callRemote<T>(what: string, data?: unknown): Promise<T> {
  const r = getState().settings.remote
  if (!hasRemote()) throw new Error('Arka uç bağlı değil')
  const res = await fetch(r.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ key: r.key, what, data }),
  })
  if (!res.ok) throw new Error(`Sunucu ${res.status}`)
  const json = (await res.json()) as { ok: boolean; data?: T; error?: string }
  if (!json.ok) throw new Error(json.error ?? 'Bilinmeyen hata')
  return json.data as T
}

/* ---------- Önbellekli kaynak ---------- */
export type Res<T> = { data: T | null; at: number; loading: boolean; error: string | null }

export function resource<T>(cacheKey: string, maxAge: number, load: () => Promise<T>) {
  let state: Res<T> = { data: null, at: 0, loading: false, error: null }
  try {
    const c = JSON.parse(localStorage.getItem(cacheKey) ?? 'null') as { data: T; at: number } | null
    if (c) state = { ...state, data: c.data, at: c.at }
  } catch {
    /* bozuk önbellek: yeniden indirilir */
  }
  const subs = new Set<() => void>()
  const set = (p: Partial<Res<T>>) => {
    state = { ...state, ...p }
    subs.forEach((f) => f())
  }
  let run = 0
  /** Bağlantı değişince eski hesabın verisi ve süren istek atılır. */
  const reset = () => {
    run++
    localStorage.removeItem(cacheKey)
    set({ data: null, at: 0, loading: false, error: null })
  }
  const refresh = async (force = false) => {
    if ((state.loading && !force) || (!force && state.data !== null && Date.now() - state.at < maxAge)) return
    const mine = ++run
    set({ loading: true, error: null })
    try {
      const data = await load()
      if (mine !== run) return
      const at = Date.now()
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ data, at }))
      } catch {
        /* depolama dolu */
      }
      set({ data, at, loading: false })
    } catch (e) {
      if (mine !== run) return
      set({ loading: false, error: e instanceof Error ? e.message : 'Alınamadı' })
    }
  }
  const sub = (f: () => void) => {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  }
  return { refresh, reset, use: () => useSyncExternalStore(sub, () => state) }
}

export const mail = resource<Mail[]>('pusula.mail', 15 * 60000, () => callRemote<Mail[]>('mail'))

/* ---------- İş başvuruları eşitleme ---------- */
/** Bilgisayardan gelen kayıtlar yenilenir, telefonda elle eklenenler kalır. */
export function mergeJobs(incoming: unknown): number {
  if (!Array.isArray(incoming)) throw new Error('Liste bekleniyordu')
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  const clean: Job[] = incoming
    .filter((j) => j && typeof j === 'object' && typeof j.id === 'string' && typeof j.company === 'string')
    .map((j) => ({
      id: j.id,
      company: j.company,
      role: str(j.role),
      status: str(j.status),
      link: str(j.link),
      next: str(j.next),
      detail: str(j.detail),
      events: Array.isArray(j.events)
        ? j.events.filter((e: { date?: unknown; label?: unknown }) => /^\d{4}-\d{2}-\d{2}$/.test(str(e?.date)) && str(e?.label))
        : [],
      source: 'sync' as const,
    }))
  setState((s) => ({ ...s, jobs: [...clean, ...s.jobs.filter((j) => j.source === 'manual')] }))
  return clean.length
}

export async function syncJobs(): Promise<number> {
  const r = await callRemote<{ jobs: unknown } | null>('jobs')
  return r ? mergeJobs(r.jobs) : 0
}
