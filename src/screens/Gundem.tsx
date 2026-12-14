import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { TOPICS, feed, mixed, type Topic } from '../lib/feed'
import { hasRemote } from '../lib/remote'
import { useStore } from '../lib/store'
import { fmtTime } from '../lib/util'
import { Chips, PageHead } from '../ui/kit'
import { NewsCard } from '../ui/cards'

export function Gundem() {
  const { data, at, loading, error } = feed.use()
  const [topic, setTopic] = useState<Topic | 'hepsi'>('hepsi')
  const remote = useStore((s) => s.settings.remote)

  // Arka uç bağlanınca şirket ve iş piyasası haberleri hemen gelsin.
  useEffect(() => {
    void feed.refresh(hasRemote() && !data?.some((i) => i.topic === 'sirket' || i.topic === 'is'))
  }, [remote.url, remote.key])

  const items = topic === 'hepsi' ? mixed(data ?? []) : (data ?? []).filter((i) => i.topic === topic)
  const needsRemote = (topic === 'sirket' || topic === 'is') && !hasRemote()

  return (
    <div className="screen">
      <PageHead
        title="Gündem"
        sub={at ? `Son güncelleme ${fmtTime(new Date(at))}` : 'Yapay zekâ ve yazılım dünyası'}
        action={
          <button className="btn ghost" onClick={() => void feed.refresh(true)} disabled={loading} aria-label="Yenile">
            <RefreshCw size={18} aria-hidden="true" className={loading ? 'spin' : undefined} />
          </button>
        }
      />
      <Chips label="Konu" value={topic} onChange={setTopic} options={TOPICS} />
      {error && <p className="muted pad">{error}</p>}
      {items.length === 0 && (
        <div className="empty">
          <p>
            {needsRemote
              ? 'Bu başlık Google hesabındaki arka uçtan gelir. Profil’deki “Google bağlantısı”ndan bağla.'
              : loading
                ? 'Haberler alınıyor…'
                : 'Gösterilecek bir şey yok. Yenile düğmesine bas.'}
          </p>
        </div>
      )}
      {items.map((i) => (
        <NewsCard key={i.id} item={i} />
      ))}
    </div>
  )
}
