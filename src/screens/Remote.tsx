import { useState } from 'react'
import { isScriptUrl, mail, syncJobs } from '../lib/remote'
import { setState, useStore } from '../lib/store'
import { toast } from '../ui/kit'

export function RemoteSettings() {
  const remote = useStore((s) => s.settings.remote)
  const [url, setUrl] = useState(remote.url)
  const [key, setKey] = useState(remote.key)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const next = { url: url.trim(), key: key.trim() }
    if (next.url && !isScriptUrl(next.url)) {
      toast('Adres https://script.google.com/macros/s/…/exec biçiminde olmalı')
      return
    }
    mail.reset()
    setState((s) => ({ ...s, settings: { ...s.settings, remote: next } }))
    if (!next.url || !next.key) {
      toast('Bağlantı kaldırıldı')
      return
    }
    setBusy(true)
    try {
      await syncJobs()
      await mail.refresh(true)
      toast('Bağlandı')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Bağlanılamadı')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="group">
      <h2>Google bağlantısı</h2>
      <div className="panel pad-in">
        <p className="muted">Mailler, şirket ve iş haberleri için kendi Apps Script adresin. Kurulum: backend/KURULUM.md</p>
        <label className="field">
          <span>Web uygulaması adresi</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" autoCapitalize="off" />
        </label>
        <label className="field">
          <span>Gizli anahtar</span>
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
        </label>
        <button className="btn ghost" onClick={() => void save()} disabled={busy}>
          {busy ? 'Deneniyor…' : 'Kaydet ve dene'}
        </button>
      </div>
    </section>
  )
}
