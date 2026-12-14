import { useState } from 'react'
import { Boxes, Briefcase, Building2, GitBranch, Newspaper, type LucideIcon } from 'lucide-react'
import type { Item, Topic } from '../lib/feed'
import { fmtDayMonthShort } from '../lib/util'

const ICONS: Record<Topic, LucideIcon> = { haber: Newspaper, model: Boxes, repo: GitBranch, sirket: Building2, is: Briefcase }

export function NewsCard({ item }: { item: Item }) {
  const [broken, setBroken] = useState(false)
  const Icon = ICONS[item.topic] ?? Newspaper
  return (
    <a className="panel news" href={item.url} target="_blank" rel="noreferrer">
      {item.image.startsWith('https://') && !broken && <img src={item.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />}
      <div className="news-body">
        <p className="news-meta">
          <Icon size={14} aria-hidden="true" />
          <span>{item.source}</span>
          {item.at > 0 && <time>{fmtDayMonthShort(new Date(item.at))}</time>}
        </p>
        <h3>{item.title}</h3>
        {item.summary && <p className="news-sum">{item.summary}</p>}
      </div>
    </a>
  )
}
