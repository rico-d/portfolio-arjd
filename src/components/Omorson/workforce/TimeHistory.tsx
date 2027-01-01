import { formatManilaClock, formatManilaDate, manilaDay } from './time'
import type { TimeEntry } from './types'

export function HistoryEntries({ entries }: { entries: TimeEntry[] }) {
  if (!entries.length) return <p>No time records for this period.</p>
  return (
    <ul className="omorson__historyList">
      {entries.map((entry) => (
        <li key={entry.id}>
          <strong>{formatManilaDate(new Date(entry.timeIn))}</strong>
          <span>In: {formatManilaClock(new Date(entry.timeIn))} · Out: {entry.timeOut
            ? `${formatManilaClock(new Date(entry.timeOut))}${manilaDay(new Date(entry.timeOut)) !== manilaDay(new Date(entry.timeIn)) ? ` (${formatManilaDate(new Date(entry.timeOut))})` : ''}`
            : 'Open shift'}</span>
          {entry.source === 'sample' && <span className="omorson__historySample">Demo sample</span>}
        </li>
      ))}
    </ul>
  )
}
