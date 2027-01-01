import { useMemo } from 'react'
import { HistoryEntries } from './TimeHistory'
import { formatManilaClock, formatManilaDate, manilaDay, manilaDayOffset } from './time'
import type { Employee, TimeEntry } from './types'

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function TimeCalendar({ employee, entries, asOf }: {
  employee: Employee
  entries: TimeEntry[]
  asOf: string
}) {
  const { weeks, otherEntries, firstDay } = useMemo(() => {
    const now = new Date(`${asOf}T12:00:00+08:00`)
    const days = Array.from({ length: 28 }, (_, index) => manilaDayOffset(now, 27 - index))
    const start = manilaDay(days[0])
    const employeeEntries = entries.filter((entry) => entry.employeeNumber === employee.number)
    const dates = new Map<string, TimeEntry[]>()
    for (const entry of employeeEntries) {
      const day = manilaDay(new Date(entry.timeIn))
      const existing = dates.get(day) ?? []
      existing.push(entry)
      dates.set(day, existing)
    }
    for (const dayEntries of dates.values()) dayEntries.sort((a, b) => a.timeIn.localeCompare(b.timeIn))
    const leading = new Date(`${start}T12:00:00+08:00`).getUTCDay()
    const cells: (Date | null)[] = [...Array<null>(leading).fill(null), ...days]
    while (cells.length % 7) cells.push(null)
    return {
      weeks: Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7))
        .map((week) => week.map((date) => date ? { date, entries: dates.get(manilaDay(date)) ?? [] } : null)),
      otherEntries: employeeEntries.filter((entry) => {
        const day = manilaDay(new Date(entry.timeIn))
        return day < start || day > asOf
      }).sort((a, b) => b.timeIn.localeCompare(a.timeIn)),
      firstDay: days[0],
    }
  }, [entries, employee.number, asOf])

  return (
    <section id={`employee-history-${employee.number}`} className="omorson__timeCalendar" aria-labelledby="omorson-calendar-title">
      <header className="omorson__calendarHeader">
        <div>
          <h3 id="omorson-calendar-title">#{employee.number} {employee.firstName} {employee.lastName}</h3>
          <p>{formatManilaDate(firstDay)} – {formatManilaDate(new Date(`${asOf}T12:00:00+08:00`))}</p>
        </div>
        <p>Philippine time · Demo samples labelled</p>
      </header>
      <p className="omorson__calendarHint">Scroll horizontally to see all days.</p>
      <div className="omorson__calendarScroll" role="region" aria-label="Time records calendar" tabIndex={0}>
        <table className="omorson__calendar">
          <thead><tr>{weekdays.map((day) => <th key={day} scope="col">{day}</th>)}</tr></thead>
          <tbody>{weeks.map((week) => (
            <tr key={week.find((day) => day)?.date.toISOString()}>
              {week.map((day, index) => day ? (
                <td key={manilaDay(day.date)} className={manilaDay(day.date) === asOf ? 'is-today' : undefined}>
                  <time dateTime={manilaDay(day.date)} aria-label={formatManilaDate(day.date)}>
                    {day.date.toLocaleDateString('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric' })}
                  </time>
                  {day.entries.map((entry) => (
                    <div className="omorson__calendarEntry" key={entry.id}>
                      <span>In: {formatManilaClock(new Date(entry.timeIn))}</span>
                      <span>Out: {entry.timeOut
                        ? `${formatManilaClock(new Date(entry.timeOut))}${manilaDay(new Date(entry.timeOut)) !== manilaDay(new Date(entry.timeIn)) ? ` (${formatManilaDate(new Date(entry.timeOut))})` : ''}`
                        : 'Open shift'}</span>
                      {entry.source === 'sample' && <span className="omorson__historySample">Demo sample</span>}
                    </div>
                  ))}
                </td>
              ) : <td key={`empty-${index}`} className="omorson__calendarEmpty" />)}
            </tr>
          ))}</tbody>
        </table>
      </div>
      {otherEntries.length > 0 && (
        <details className="omorson__calendarOther">
          <summary>Other dates ({otherEntries.length})</summary>
          <HistoryEntries entries={otherEntries} />
        </details>
      )}
    </section>
  )
}
