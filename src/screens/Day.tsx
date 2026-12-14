import { useSyncExternalStore } from 'react'
import { Chips } from '../ui/kit'
import { Payments } from './Payments'
import { Quran } from './Quran'
import { Todos } from './Todos'

export type DayPart = 'todo' | 'pay' | 'quran'

let part: DayPart = 'todo'
const subs = new Set<() => void>()
export function setDayPart(p: DayPart) {
  part = p
  subs.forEach((f) => f())
}
const sub = (f: () => void) => {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}

export function Day({ now }: { now: Date }) {
  const current = useSyncExternalStore(sub, () => part)
  return (
    <div className="day">
      <Chips<DayPart>
        label="Günüm bölümü"
        value={current}
        onChange={setDayPart}
        options={[
          { value: 'todo', label: 'Yapılacaklar' },
          { value: 'pay', label: 'Ödemeler' },
          { value: 'quran', label: 'Kur’an' },
        ]}
      />
      {current === 'todo' && <Todos />}
      {current === 'pay' && <Payments now={now} />}
      {current === 'quran' && <Quran />}
    </div>
  )
}
