import { useEffect, useMemo, useRef, useState } from 'react'
import { HistoryEntries } from './TimeHistory'
import { formatManilaClock, formatManilaDate, manilaDay, manilaDayOffset, manilaMonthsAhead } from './time'
import type { Employee, OmorsonProject, TimeEntry } from './types'

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthNumber - 1 + offset, 1, 12)).toISOString().slice(0, 7)
}

export default function TimeCalendar({ employee, entries, asOf, mode = 'admin', projects }: {
  employee: Employee
  entries: TimeEntry[]
  asOf: string
  mode?: 'admin' | 'employee'
  projects?: OmorsonProject[]
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [selectedMonth, setSelectedMonth] = useState(() => asOf.slice(0, 7))
  const now = new Date(`${asOf}T12:00:00+08:00`)
  const rangeStart = manilaDay(manilaDayOffset(now, 27))
  const rangeEnd = mode === 'employee' ? manilaMonthsAhead(now, 6) : asOf
  const firstMonth = rangeStart.slice(0, 7)
  const lastMonth = rangeEnd.slice(0, 7)
  const month = selectedMonth < firstMonth ? firstMonth : selectedMonth > lastMonth ? lastMonth : selectedMonth
  const { weeks, otherEntries, firstDay, lastDay } = useMemo(() => {
    const now = new Date(`${asOf}T12:00:00+08:00`)
    const first = new Date(`${rangeStart}T12:00:00+08:00`)
    const last = new Date(`${rangeEnd}T12:00:00+08:00`)
    const monthStart = new Date(`${month}-01T12:00:00+08:00`)
    const [year, monthNumber] = month.split('-').map(Number)
    const dayCount = mode === 'employee'
      ? new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
      : 28
    const days = mode === 'employee'
      ? Array.from({ length: dayCount }, (_, index) => manilaDayOffset(monthStart, -index))
      : Array.from({ length: dayCount }, (_, index) => manilaDayOffset(now, 27 - index))
    const employeeEntries = entries.filter((entry) => entry.employeeNumber === employee.number)
    const employeeProjects = mode === 'employee' ? (projects ?? []).flatMap((project) => {
      const assignment = project.assignments.find((item) => item.employeeNumber === employee.number)
      return assignment ? [{ project, assignment }] : []
    }) : []
    const dates = new Map<string, TimeEntry[]>()
    for (const entry of employeeEntries) {
      const day = manilaDay(new Date(entry.timeIn))
      const existing = dates.get(day) ?? []
      existing.push(entry)
      dates.set(day, existing)
    }
    for (const dayEntries of dates.values()) dayEntries.sort((a, b) => a.timeIn.localeCompare(b.timeIn))
    const leading = (mode === 'employee' ? monthStart : first).getUTCDay()
    const cells: (Date | null)[] = [...Array<null>(leading).fill(null), ...days]
    while (cells.length % 7) cells.push(null)
    return {
      weeks: Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7))
        .map((week) => week.map((date) => {
          if (!date) return null
          const day = manilaDay(date)
          const available = day >= rangeStart && day <= rangeEnd
          return {
            date,
            available,
            entries: available ? dates.get(day) ?? [] : [],
            projects: available ? employeeProjects.filter(({ project }) => project.startDate <= day && project.endDate >= day) : [],
          }
        })),
      otherEntries: employeeEntries.filter((entry) => {
        const day = manilaDay(new Date(entry.timeIn))
        return day < rangeStart || day > rangeEnd
      }).sort((a, b) => b.timeIn.localeCompare(a.timeIn)),
      firstDay: first,
      lastDay: last,
    }
  }, [entries, employee.number, asOf, mode, projects, month, rangeStart, rangeEnd])

  useEffect(() => {
    if (mode === 'employee' && scrollRef.current) scrollRef.current.scrollTop = 0
  }, [mode, month])

  return (
    <section id={`employee-history-${employee.number}`} className="omorson__timeCalendar" aria-labelledby="omorson-calendar-title">
      <header className="omorson__calendarHeader">
        <div>
          {mode === 'employee' ? <h2 id="omorson-calendar-title">Time and project calendar</h2> : <h3 id="omorson-calendar-title">#{employee.number} {employee.firstName} {employee.lastName}</h3>}
          <p>{mode === 'employee' && 'Schedule range: '}{formatManilaDate(firstDay)} – {formatManilaDate(lastDay)}</p>
        </div>
        <p>Philippine time · Demo samples labelled{mode === 'employee' && !projects ? ' · Project schedule unavailable' : ''}</p>
      </header>
      {mode === 'employee' && (
        <nav className="omorson__calendarNavigation" aria-label="Calendar months">
          <div className="omorson__calendarMonth" aria-live="polite" aria-atomic="true">
            <h3>{new Date(`${month}-01T12:00:00+08:00`).toLocaleDateString('en-PH', { timeZone: 'Asia/Manila', month: 'long', year: 'numeric' })}</h3>
          </div>
          <div className="omorson__calendarControls">
            <button type="button" onClick={() => setSelectedMonth(asOf.slice(0, 7))} disabled={month === asOf.slice(0, 7)}>Today</button>
            <button type="button" aria-label="Previous month" onClick={() => setSelectedMonth(shiftMonth(month, -1))} disabled={month === firstMonth}>&lt;</button>
            <button type="button" aria-label="Next month" onClick={() => setSelectedMonth(shiftMonth(month, 1))} disabled={month === lastMonth}>&gt;</button>
          </div>
        </nav>
      )}
      <p className="omorson__calendarHint">Scroll horizontally to see all days.</p>
      <div ref={scrollRef} className="omorson__calendarScroll" role="region" aria-label="Time records calendar" tabIndex={0}>
        <table className={`omorson__calendar${mode === 'employee' ? ' omorson__calendar--schedule' : ''}`}>
          <thead><tr>{weekdays.map((day) => <th key={day} scope="col">{day}</th>)}</tr></thead>
          <tbody>{weeks.map((week) => (
            <tr key={week.find((day) => day)?.date.toISOString()}>
              {week.map((day, index) => day ? (
                <td key={manilaDay(day.date)} className={!day.available ? 'is-outside-range' : manilaDay(day.date) === asOf ? 'is-today' : undefined} data-today={manilaDay(day.date) === asOf ? 'true' : undefined}>
                  <time dateTime={manilaDay(day.date)} aria-label={`${formatManilaDate(day.date)}${day.available ? '' : ', outside schedule range'}`}>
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
                  {day.projects.map(({ project, assignment }) => (
                    <div className="omorson__calendarProject" key={project.id}>
                      <strong>{project.name}</strong>
                      {assignment.offsiteDates.includes(manilaDay(day.date)) && <span>Not needed on site</span>}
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
