import type { Job } from './store'
import { daysUntil } from './util'

export const STATUSES = ['💡 Fırsat', '📝 Hazırlanıyor', '📤 Gönderildi', '📞 Ön görüşme', '🧪 Test / Ödev', '🤝 Mülakat', '🎉 Teklif', '❌ Ret']

export type Upcoming = { job: Job; date: string; label: string; days: number }

/** Bütün başvuruların bugünden sonraki tarihleri, yakından uzağa. */
export function upcoming(jobs: Job[], now = new Date()): Upcoming[] {
  return jobs
    .filter((j) => !j.status.includes('Ret'))
    .flatMap((job) => job.events.map((e) => ({ job, date: e.date, label: e.label, days: daysUntil(e.date, now) })))
    .filter((e) => e.days >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
}

export const inDays = (d: number) => (d === 0 ? 'Bugün' : d === 1 ? 'Yarın' : `${d} gün`)
