import { callRemote, hasRemote, resource } from './remote'

export type Topic = 'haber' | 'model' | 'repo' | 'sirket' | 'is'
export type Item = { id: string; topic: Topic; title: string; summary: string; url: string; image: string; source: string; at: number }

export const TOPICS: { value: Topic | 'hepsi'; label: string }[] = [
  { value: 'hepsi', label: 'Hepsi' },
  { value: 'haber', label: 'AI haberleri' },
  { value: 'model', label: 'Modeller' },
  { value: 'repo', label: 'Repolar' },
  { value: 'sirket', label: 'Google · NVIDIA' },
  { value: 'is', label: 'İş piyasası' },
]

const TASKS: Record<string, string> = {
  'text-generation': 'Metin ve kod üretir',
  'image-text-to-text': 'Görsel ve metni birlikte anlar',
  'text-to-image': 'Yazıdan görsel üretir',
  'image-to-image': 'Görsel düzenler',
  'text-to-video': 'Yazıdan video üretir',
  'image-to-video': 'Görselden video üretir',
  'text-to-speech': 'Yazıyı sese çevirir',
  'automatic-speech-recognition': 'Konuşmayı yazıya çevirir',
  'any-to-any': 'Metin, görsel ve ses arasında çalışır',
  'image-to-3d': 'Görselden 3B model üretir',
}

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`${new URL(url).host}: ${res.status}`)
  return (await res.json()) as T
}

async function repos(): Promise<Item[]> {
  const since = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
  type R = { items: { id: number; full_name: string; description: string | null; html_url: string; stargazers_count: number; language: string | null; created_at: string }[] }
  const r = await json<R>(`https://api.github.com/search/repositories?q=created:>${since}+stars:>100&sort=stars&order=desc&per_page=15`)
  return r.items.map((x) => ({
    id: `gh${x.id}`,
    topic: 'repo',
    title: x.full_name,
    summary: x.description ?? '',
    url: x.html_url,
    image: `https://opengraph.githubassets.com/1/${x.full_name}`,
    source: `★ ${x.stargazers_count.toLocaleString('tr-TR')}${x.language ? ` · ${x.language}` : ''}`,
    at: Date.parse(x.created_at),
  }))
}

async function models(): Promise<Item[]> {
  type M = { id: string; likes: number; pipeline_tag?: string; createdAt?: string }
  const r = await json<M[]>('https://huggingface.co/api/models?sort=trendingScore&limit=15')
  return r.map((m) => ({
    id: `hf${m.id}`,
    topic: 'model',
    title: m.id,
    summary: TASKS[m.pipeline_tag ?? ''] ?? m.pipeline_tag ?? '',
    url: `https://huggingface.co/${m.id}`,
    image: '',
    source: `Hugging Face · ♥ ${m.likes.toLocaleString('tr-TR')}`,
    at: m.createdAt ? Date.parse(m.createdAt) : 0,
  }))
}

async function hackerNews(): Promise<Item[]> {
  const since = Math.floor(Date.now() / 1000) - 4 * 86400
  type H = { hits: { objectID: string; title: string; url: string | null; points: number; created_at_i: number }[] }
  const r = await json<H>(`https://hn.algolia.com/api/v1/search?tags=story&query=AI&numericFilters=created_at_i>${since},points>80&hitsPerPage=15`)
  return r.hits.map((h) => ({
    id: `hn${h.objectID}`,
    topic: 'haber',
    title: h.title,
    summary: '',
    url: h.url ?? `https://news.ycombinator.com/item?id=${h.objectID}`,
    image: '',
    source: `Hacker News · ${h.points} puan`,
    at: h.created_at_i * 1000,
  }))
}

/** Bir kaynak düşerse ötekiler yine gösterilir; hepsi düşerse hata verilir. */
async function load(): Promise<Item[]> {
  const jobs = [repos(), models(), hackerNews()]
  if (hasRemote()) jobs.unshift(callRemote<Item[]>('feed')) // resmi duyurular listede öne gelsin
  const done = await Promise.allSettled(jobs)
  const items = done.flatMap((d) => (d.status === 'fulfilled' ? d.value : []))
  if (!items.length) throw new Error('Haberler alınamadı. İnternet bağlantını kontrol et.')
  return [...new Map(items.map((i) => [i.id, i])).values()].filter((i) => /^https?:\/\//.test(i.url))
}

export const feed = resource<Item[]>('pusula.feed', 3 * 3600000, load)

/** Konular sırayla karışır; tek kaynak listenin başını doldurmaz. */
export function mixed(items: Item[]): Item[] {
  const groups = TOPICS.slice(1).map((t) => items.filter((i) => i.topic === t.value))
  const out: Item[] = []
  for (let n = 0; groups.some((g) => n < g.length); n++) for (const g of groups) if (g[n]) out.push(g[n])
  return out
}
