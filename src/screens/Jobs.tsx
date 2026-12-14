import { useState } from 'react'
import { ExternalLink, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { STATUSES, inDays, upcoming } from '../lib/jobs'
import { hasRemote, mergeJobs, syncJobs } from '../lib/remote'
import { setState, useStore, type Job } from '../lib/store'
import { fmtDayMonth, parseYmd, uid } from '../lib/util'
import { Chips, PageHead, Sheet, toast } from '../ui/kit'

const blank = (): Job => ({ id: uid(), company: '', role: '', status: STATUSES[2], link: '', next: '', detail: '', events: [], source: 'manual' })

export function Jobs({ now }: { now: Date }) {
  const jobs = useStore((s) => s.jobs)
  const [openId, setOpenId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Job | null>(null)
  const [paste, setPaste] = useState('')
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState<'basvuru' | 'firsat'>('basvuru')
  const open = jobs.find((j) => j.id === openId)
  const dates = upcoming(jobs, now).slice(0, 6)
  const list = jobs.filter((j) => j.status.includes('Fırsat') === (filter === 'firsat'))

  const sync = async () => {
    setBusy(true)
    try {
      const n = await syncJobs()
      toast(n ? `${n} kayıt eşitlendi` : 'Arka uçta henüz kayıt yok')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Eşitlenemedi')
    } finally {
      setBusy(false)
    }
  }

  const importPaste = () => {
    try {
      const parsed = JSON.parse(paste)
      toast(`${mergeJobs(parsed.jobs ?? parsed)} kayıt aktarıldı`)
      setPaste('')
    } catch {
      toast('Bu metin geçerli bir aktarım değil')
    }
  }

  return (
    <div className="screen">
      <PageHead
        title="İş"
        sub={`${jobs.filter((j) => !j.status.includes('Fırsat')).length} başvuru, ${jobs.filter((j) => j.status.includes('Fırsat')).length} fırsat`}
        action={
          <div className="head-actions">
            {hasRemote() && (
              <button className="btn ghost" onClick={() => void sync()} disabled={busy} aria-label="Eşitle">
                <RefreshCw size={18} aria-hidden="true" className={busy ? 'spin' : undefined} />
              </button>
            )}
            <button className="btn primary" onClick={() => setDraft(blank())} aria-label="Başvuru ekle">
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        }
      />

      {dates.length > 0 && (
        <section className="group">
          <h2>Yaklaşan tarihler</h2>
          <ul className="panel rows">
            {dates.map((e) => (
              <li key={`${e.job.id}${e.date}${e.label}`}>
                <button className="row" onClick={() => setOpenId(e.job.id)}>
                  <span className="row-main">
                    {e.job.company}
                    <small>
                      {e.label} · {fmtDayMonth(parseYmd(e.date))}
                    </small>
                  </span>
                  <span className={`due${e.days <= 3 ? ' near' : ''}`}>{inDays(e.days)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Chips
        label="Liste"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'basvuru', label: 'Başvurularım' },
          { value: 'firsat', label: 'Fırsatlar' },
        ]}
      />

      {list.length > 0 ? (
        <ul className="panel rows big">
          {list.map((j) => (
            <li key={j.id}>
              <button className="row" onClick={() => setOpenId(j.id)}>
                <span className="row-main">
                  {j.company}
                  <small>{j.role}</small>
                </span>
                <span className="status">{j.status}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <p>Kayıt yok. + ile elle ekle ya da aşağıya bilgisayardaki aktarım metnini yapıştır.</p>
        </div>
      )}

      {!hasRemote() && (
        <div className="panel pad-in">
          <p className="muted">Bilgisayarda oluşan gunum-aktar.json içeriğini buraya yapıştır.</p>
          <textarea rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="Aktarım metni" />
          <button className="btn ghost" disabled={!paste.trim()} onClick={importPaste}>
            İçe aktar
          </button>
        </div>
      )}

      <Sheet open={!!open} onClose={() => setOpenId(null)} title={open?.company ?? ''}>
        {open && (
          <div className="detail">
            <p className="muted">
              {open.role} · {open.status}
            </p>
            {open.link.startsWith('http') && (
              <a className="btn primary wide" href={open.link} target="_blank" rel="noreferrer">
                <ExternalLink size={17} aria-hidden="true" /> İlanı aç
              </a>
            )}
            {open.events.map((e) => (
              <p key={e.date + e.label} className="note">
                {fmtDayMonth(parseYmd(e.date))}: {e.label}
              </p>
            ))}
            {open.next && <p className="note">{open.next}</p>}
            {open.detail && <p className="note">{open.detail}</p>}
            {open.source === 'manual' ? (
              <div className="btn-row">
                <button
                  className="btn ghost"
                  onClick={() => {
                    setDraft(open)
                    setOpenId(null)
                  }}
                >
                  Düzenle
                </button>
                <button
                  className="btn danger"
                  onClick={() => {
                    setState((s) => ({ ...s, jobs: s.jobs.filter((j) => j.id !== open.id) }))
                    setOpenId(null)
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" /> Sil
                </button>
              </div>
            ) : (
              <p className="stamp">Bu kayıt bilgisayardan geliyor; takip.md’de değiştirip yeniden aktar.</p>
            )}
          </div>
        )}
      </Sheet>

      <Sheet open={!!draft} onClose={() => setDraft(null)} title="Başvuru">
        {draft && (
          <JobForm
            key={draft.id}
            job={draft}
            onSave={(j) => {
              setState((s) => ({ ...s, jobs: [j, ...s.jobs.filter((x) => x.id !== j.id)] }))
              setDraft(null)
            }}
          />
        )}
      </Sheet>
    </div>
  )
}

function JobForm({ job, onSave }: { job: Job; onSave: (j: Job) => void }) {
  const [j, setJ] = useState(job)
  const [date, setDate] = useState(job.events[0]?.date ?? '')
  const [label, setLabel] = useState(job.events[0]?.label ?? '')
  const text = (key: 'company' | 'role' | 'link', title: string) => (
    <label className="field">
      <span>{title}</span>
      <input value={j[key]} onChange={(e) => setJ({ ...j, [key]: e.target.value })} />
    </label>
  )
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!j.company.trim()) return
        onSave({ ...j, events: date ? [{ date, label: label.trim() || 'Tarih' }] : [] })
      }}
    >
      {text('company', 'Şirket / kurum')}
      {text('role', 'Pozisyon')}
      {text('link', 'İlan linki')}
      <div className="field">
        <span>Durum</span>
        <Chips label="Durum" value={j.status} onChange={(v) => setJ({ ...j, status: v })} options={STATUSES.map((s) => ({ value: s, label: s }))} />
      </div>
      <div className="field-2">
        <label className="field">
          <span>Tarih</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field">
          <span>Ne tarihi</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Sınav, mülakat…" />
        </label>
      </div>
      <label className="field">
        <span>İş tanımı / not</span>
        <textarea rows={4} value={j.detail} onChange={(e) => setJ({ ...j, detail: e.target.value })} />
      </label>
      <button className="btn primary wide" disabled={!j.company.trim()}>
        Kaydet
      </button>
    </form>
  )
}
