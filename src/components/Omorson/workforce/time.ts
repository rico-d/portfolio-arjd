import type { TimeEntry } from './types'

const zone = 'Asia/Manila'
const clockFormatter = new Intl.DateTimeFormat('en-PH', {
  timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
})
const dateFormatter = new Intl.DateTimeFormat('en-PH', {
  timeZone: zone, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
})
const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
})

export function formatManilaClock(date: Date): string {
  return clockFormatter.format(date)
}

export function formatManilaDate(date: Date): string {
  return dateFormatter.format(date)
}

export function manilaDay(date: Date): string {
  const parts = Object.fromEntries(dayFormatter.formatToParts(date).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function manilaDayOffset(date: Date, daysAgo: number): Date {
  const midnight = Date.parse(`${manilaDay(date)}T00:00:00+08:00`)
  return new Date(midnight - daysAgo * 86_400_000)
}

export function manilaMonthsAhead(date: Date, months: number): string {
  const [year, month, day] = manilaDay(date).split('-').map(Number)
  const target = new Date(Date.UTC(year, month - 1 + months, 1, 12))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(day, lastDay))
  return target.toISOString().slice(0, 10)
}

export function lastFourWeeks(entries: TimeEntry[], now: Date) {
  return Array.from({ length: 4 }, (_, index) => {
    const end = manilaDayOffset(now, index * 7)
    const start = manilaDayOffset(now, index * 7 + 6)
    const startDay = manilaDay(start)
    const endDay = manilaDay(end)
    return {
      start,
      end,
      entries: entries
        .filter((entry) => {
          const day = manilaDay(new Date(entry.timeIn))
          return day >= startDay && day <= endDay
        })
        .sort((a, b) => b.timeIn.localeCompare(a.timeIn)),
    }
  })
}

export function entriesForManilaDay(entries: TimeEntry[], employeeNumber: number, date: Date): TimeEntry[] {
  const day = manilaDay(date)
  return entries
    .filter((entry) => entry.employeeNumber === employeeNumber &&
      (manilaDay(new Date(entry.timeIn)) === day || (entry.timeOut !== undefined && manilaDay(new Date(entry.timeOut)) === day)))
    .sort((a, b) => b.timeIn.localeCompare(a.timeIn))
}
