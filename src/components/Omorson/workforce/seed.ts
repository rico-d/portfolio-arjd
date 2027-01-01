import { manilaDay, manilaDayOffset } from './time'
import { DEPARTMENTS, type Employee, type TimeEntry, type WorkforceData } from './types'

const firstNames = ['Ari', 'Bea', 'Cai', 'Dani', 'Eli', 'Finn', 'Gia', 'Hali', 'Ira', 'Jules']
const lastNames = ['Avena', 'Bayani', 'Cielo', 'Dalisay', 'Estrella']
const positions = ['Design Engineer', 'Procurement Coordinator', 'Site Supervisor', 'Maintenance Planner', 'Safety Officer', 'Office Coordinator']

export function createSeedData(): WorkforceData {
  const employees: Employee[] = Array.from({ length: 50 }, (_, index) => {
    const departmentIndex = index % DEPARTMENTS.length
    return {
      number: index + 1,
      firstName: firstNames[index % firstNames.length],
      lastName: lastNames[Math.floor(index / firstNames.length)],
      department: DEPARTMENTS[departmentIndex],
      position: positions[departmentIndex],
      active: true,
    }
  })
  return { version: 1, employees, entries: [] }
}

export function addSampleHistory(data: WorkforceData, now: Date): WorkforceData {
  const today = manilaDay(now)
  const candidates: Array<{ day: string; number: number }> = []
  for (let daysAgo = 27; daysAgo >= 1; daysAgo--) {
    const day = manilaDay(manilaDayOffset(now, daysAgo))
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay()
    if (weekday === 0 || weekday === 6) continue
    for (const employee of data.employees) {
      const overlaps = data.entries.some((entry) => {
        if (entry.employeeNumber !== employee.number) return false
        const start = manilaDay(new Date(entry.timeIn))
        const end = entry.timeOut ? manilaDay(new Date(entry.timeOut)) : today
        return start <= day && end >= day
      })
      if (!overlaps) candidates.push({ day, number: employee.number })
    }
  }
  const lateIndexes = new Set([0, Math.floor(candidates.length / 2)])
  const ids = new Set(data.entries.map((entry) => entry.id))
  const samples: TimeEntry[] = candidates.map(({ day, number }, index) => {
    const ordinal = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000)
    const variation = (ordinal * 17 + number * 31) % 1000
    const arrival = Date.parse(`${day}T09:00:00+08:00`) +
      (lateIndexes.has(index) ? (61 + variation % 360) : -(1 + variation)) * 1000
    const departure = Date.parse(`${day}T17:00:00+08:00`) + (61 + (variation * 7) % 1080) * 1000
    const baseId = `sample-${day}-${number}`
    let id = baseId
    let suffix = 1
    while (ids.has(id)) id = `${baseId}-${suffix++}`
    ids.add(id)
    return { id, employeeNumber: number, timeIn: new Date(arrival).toISOString(), timeOut: new Date(departure).toISOString(), source: 'sample' }
  })
  return { ...data, entries: [...data.entries, ...samples], sampleHistorySeeded: true }
}
