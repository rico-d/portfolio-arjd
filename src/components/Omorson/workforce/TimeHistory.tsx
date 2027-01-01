import { useMemo } from 'react'
import { formatManilaClock, formatManilaDate, lastFourWeeks, manilaDay } from './time'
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

export default function TimeHistory({ entries, employeeNumber, asOf }: {
  entries: TimeEntry[]
  employeeNumber: number
  asOf: string
}) {
  const weeks = useMemo(() => {
    const employeeEntries = entries.filter((entry) => entry.employeeNumber === employeeNumber)
    return lastFourWeeks(employeeEntries, new Date(`${asOf}T12:00:00+08:00`))
  }, [entries, employeeNumber, asOf])

  return (
    <div className="omorson__history">
      <p>Last four weeks, including today. Times are Philippine time; demo samples are labelled.</p>
      {weeks.map((week, index) => (
        <section key={week.start.toISOString()} className="omorson__historyWeek">
          <h3>Week {index + 1} <span>{formatManilaDate(week.start)} – {formatManilaDate(week.end)}</span></h3>
          <HistoryEntries entries={week.entries} />
        </section>
      ))}
    </div>
  )
}
