import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteEmployee, readWorkforce, recordTime, resetWorkforce, saveEmployee, WORKFORCE_KEY } from './repository'
import { addSampleHistory, createSeedData } from './seed'
import { entriesForManilaDay, formatManilaClock, formatManilaDate, lastFourWeeks, manilaDay } from './time'

beforeEach(() => {
  localStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('Omorson workforce repository', () => {
  it('starts with 50 repeatable fictional employees in six departments', () => {
    const data = readWorkforce()
    expect(data.employees.map((employee) => employee.number)).toEqual(Array.from({ length: 50 }, (_, index) => index + 1))
    expect(new Set(data.employees.map((employee) => employee.department)).size).toBe(6)
    expect(readWorkforce()).toEqual(data)
  })

  it('enforces one open shift and records an overnight shift in UTC', () => {
    const start = new Date('2024-01-01T15:59:00.000Z')
    const end = new Date('2024-01-01T16:01:00.000Z')
    const before = readWorkforce().entries.length
    const open = recordTime(1, 'in', start)
    expect(open.entries.find((entry) => entry.timeIn === start.toISOString())?.employeeNumber).toBe(1)
    expect(() => recordTime(1, 'in', start)).toThrow('already been recorded')
    expect(readWorkforce().entries).toHaveLength(before + 1)
    expect(() => recordTime(1, 'out', new Date('2024-01-01T15:00:00.000Z'))).toThrow('earlier')
    const closed = recordTime(1, 'out', end)
    expect(closed.entries.find((entry) => entry.timeIn === start.toISOString())?.timeOut).toBe(end.toISOString())
    expect(entriesForManilaDay(closed.entries, 1, end)).toHaveLength(1)
    expect(() => recordTime(1, 'out', end)).toThrow('no open shift')
  })

  it('moves history with a renumbered employee and removes it on deletion', () => {
    recordTime(1, 'in')
    deleteEmployee(2)
    const employee = readWorkforce().employees.find((item) => item.number === 1)!
    expect(() => saveEmployee({ ...employee, number: 3 }, 1)).toThrow('already in use')
    const moved = saveEmployee({ ...employee, number: 2 }, 1)
    expect(moved.entries.some((entry) => entry.employeeNumber === 1)).toBe(false)
    expect(moved.entries.some((entry) => entry.employeeNumber === 2)).toBe(true)
    expect(deleteEmployee(2).entries.some((entry) => entry.employeeNumber === 2)).toBe(false)
    expect(resetWorkforce().employees).toHaveLength(50)
  })

  it('creates four weeks of weekday samples with exactly two late arrivals', () => {
    const now = new Date('2027-01-01T04:00:00.000Z')
    const data = addSampleHistory(createSeedData(), now)
    const weeks = lastFourWeeks(data.entries, now)
    expect(weeks).toHaveLength(4)
    expect(data.entries).toHaveLength(950)
    expect(new Set(data.entries.map((entry) => entry.employeeNumber)).size).toBe(50)
    for (const employee of data.employees) {
      expect(data.entries.filter((entry) => entry.employeeNumber === employee.number)).toHaveLength(19)
    }
    expect(data.entries.every((entry) => entry.source === 'sample' && entry.timeOut && manilaDay(new Date(entry.timeIn)) < manilaDay(now))).toBe(true)
    const late = data.entries.filter((entry) => {
      const local = new Date(new Date(entry.timeIn).getTime() + 8 * 60 * 60 * 1000)
      return local.getUTCHours() >= 9
    })
    expect(late).toHaveLength(2)
    for (const entry of data.entries) {
      const localIn = new Date(new Date(entry.timeIn).getTime() + 8 * 60 * 60 * 1000)
      const localOut = new Date(new Date(entry.timeOut!).getTime() + 8 * 60 * 60 * 1000)
      expect(localIn.getUTCDay()).not.toBe(0)
      expect(localIn.getUTCDay()).not.toBe(6)
      expect([8, 9]).toContain(localIn.getUTCHours())
      expect(localOut.getUTCHours()).toBe(17)
      expect(localOut.getUTCMinutes()).toBeGreaterThan(0)
    }
    expect(weeks.flatMap((week) => week.entries)).toHaveLength(data.entries.length)
  })

  it('migrates existing data once without replacing entries or filling an overlapping shift', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-01T04:00:00.000Z'))
    const legacy = createSeedData()
    const original = { id: 'existing', employeeNumber: 1, timeIn: '2026-12-29T01:13:00.000Z', timeOut: '2026-12-29T09:10:00.000Z' }
    legacy.entries.push(original)
    localStorage.setItem(WORKFORCE_KEY, JSON.stringify(legacy))
    const migrated = readWorkforce()
    expect(migrated.entries).toContainEqual(original)
    expect(migrated.entries.filter((entry) => entry.employeeNumber === 1 && manilaDay(new Date(entry.timeIn)) === '2026-12-29')).toEqual([original])
    expect(readWorkforce()).toEqual(migrated)
    deleteEmployee(1)
    saveEmployee({ ...legacy.employees[0], firstName: 'Replacement' })
    expect(readWorkforce().entries.some((entry) => entry.employeeNumber === 1)).toBe(false)
  })

  it('never overwrites data after a failed or invalid read and reports write failures', () => {
    localStorage.setItem(WORKFORCE_KEY, '{bad data')
    const write = vi.spyOn(Storage.prototype, 'setItem')
    expect(() => resetWorkforce()).toThrow('invalid')
    expect(write).not.toHaveBeenCalled()
    expect(localStorage.getItem(WORKFORCE_KEY)).toBe('{bad data')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(() => recordTime(1, 'in')).toThrow('Cannot read')
    expect(write).not.toHaveBeenCalled()
    vi.restoreAllMocks()
    localStorage.clear()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    expect(() => recordTime(1, 'in')).toThrow('Could not save')
  })
})

describe('Philippine time', () => {
  it('formats the Manila date and time independent of the device zone', () => {
    const instant = new Date('2024-01-01T16:30:45.000Z')
    expect(formatManilaClock(instant)).toBe('12:30:45 AM')
    expect(formatManilaClock(new Date('2024-01-02T09:07:08.000Z'))).toBe('05:07:08 PM')
    expect(formatManilaDate(instant)).toContain('January 2, 2024')
  })
})
