import { addSampleHistory, createSeedData } from './seed'
import { isProject } from './projectValidation'
import { DEPARTMENTS, type Employee, type OmorsonProject, type TimeEntry, type WorkforceData } from './types'

export const WORKFORCE_KEY = 'omorson:workforce:v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isEmployee(value: unknown): value is Employee {
  return isRecord(value) && Number.isInteger(value.number) && Number(value.number) >= 1 && Number(value.number) <= 50 &&
    typeof value.firstName === 'string' && value.firstName.trim().length > 0 &&
    typeof value.lastName === 'string' && value.lastName.trim().length > 0 &&
    typeof value.position === 'string' && value.position.trim().length > 0 &&
    typeof value.department === 'string' && DEPARTMENTS.some((department) => department === value.department) &&
    typeof value.active === 'boolean'
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString() === value
}

function isTimeEntry(value: unknown): value is TimeEntry {
  return isRecord(value) && typeof value.id === 'string' && value.id.length > 0 &&
    Number.isInteger(value.employeeNumber) && Number(value.employeeNumber) >= 1 && Number(value.employeeNumber) <= 50 &&
    isIsoDate(value.timeIn) && (value.timeOut === undefined || isIsoDate(value.timeOut)) &&
    (value.source === undefined || value.source === 'sample')
}

function isWorkforceData(value: unknown): value is WorkforceData {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.employees) || !Array.isArray(value.entries) ||
      (value.sampleHistorySeeded !== undefined && value.sampleHistorySeeded !== true)) return false
  if (!value.employees.every(isEmployee) || !value.entries.every(isTimeEntry) ||
      (value.projects !== undefined && (!Array.isArray(value.projects) || !value.projects.every(isProject)))) return false
  const employees: Employee[] = value.employees
  const entries: TimeEntry[] = value.entries
  const numbers = new Set(employees.map((employee) => employee.number))
  const openNumbers = entries.filter((entry) => !entry.timeOut).map((entry) => entry.employeeNumber)
  return numbers.size === employees.length &&
    new Set(entries.map((entry) => entry.id)).size === entries.length &&
    new Set(openNumbers).size === openNumbers.length &&
    entries.every((entry) => numbers.has(entry.employeeNumber)) &&
    (value.projects === undefined || (
      new Set(value.projects.map((project) => project.id)).size === value.projects.length &&
      value.projects.every((project) => project.assignments.every((assignment) => numbers.has(assignment.employeeNumber)))
    ))
}

export function readWorkforce(): WorkforceData {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(WORKFORCE_KEY)
  } catch {
    throw new Error('Cannot read demo data from browser storage. Check browser storage settings.')
  }
  if (raw === null) {
    const data = addSampleHistory(createSeedData(), new Date())
    writeWorkforce(data)
    return data
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('Saved demo data is invalid. It has not been changed.')
  }
  if (!isWorkforceData(parsed)) throw new Error('Saved demo data is invalid. It has not been changed.')
  if (!parsed.sampleHistorySeeded) {
    const data = addSampleHistory(parsed, new Date())
    writeWorkforce(data)
    return data
  }
  return parsed
}

function writeWorkforce(data: WorkforceData): void {
  try {
    window.localStorage.setItem(WORKFORCE_KEY, JSON.stringify(data))
  } catch {
    throw new Error('Could not save demo data. Check browser storage settings and try again.')
  }
}

export function replaceProjects(projects: OmorsonProject[]): WorkforceData {
  const data = readWorkforce()
  const next = { ...data, projects }
  if (!isWorkforceData(next)) throw new Error('Project data is invalid or references an unknown employee.')
  writeWorkforce(next)
  return next
}

export function saveEmployee(employee: Employee, originalNumber?: number): WorkforceData {
  if (!isEmployee(employee)) throw new Error('Enter a number from 1 to 50, a name, department and position.')
  const data = readWorkforce()
  if (originalNumber !== undefined && !data.employees.some((item) => item.number === originalNumber)) {
    throw new Error('This employee no longer exists. Reload the roster and try again.')
  }
  if (data.employees.some((item) => item.number === employee.number && item.number !== originalNumber)) {
    throw new Error('That employee number is already in use.')
  }
  const clean = { ...employee, firstName: employee.firstName.trim(), lastName: employee.lastName.trim(), position: employee.position.trim() }
  const next: WorkforceData = {
    ...data,
    employees: originalNumber === undefined
      ? [...data.employees, clean]
      : data.employees.map((item) => item.number === originalNumber ? clean : item),
    entries: originalNumber === undefined ? data.entries : data.entries.map((entry) =>
      entry.employeeNumber === originalNumber ? { ...entry, employeeNumber: clean.number } : entry),
    projects: data.projects?.map((project) => ({
      ...project,
      assignments: project.assignments.map((assignment) =>
        assignment.employeeNumber === originalNumber ? { ...assignment, employeeNumber: clean.number } : assignment),
    })),
  }
  writeWorkforce(next)
  return next
}

export function deleteEmployee(number: number): WorkforceData {
  const data = readWorkforce()
  if (!data.employees.some((employee) => employee.number === number)) throw new Error('This employee no longer exists.')
  const next = {
    ...data,
    employees: data.employees.filter((employee) => employee.number !== number),
    entries: data.entries.filter((entry) => entry.employeeNumber !== number),
    projects: data.projects?.map((project) => ({
      ...project,
      assignments: project.assignments.filter((assignment) => assignment.employeeNumber !== number),
    })),
  }
  writeWorkforce(next)
  return next
}

export function resetWorkforce(projects?: OmorsonProject[]): WorkforceData {
  const previous = readWorkforce()
  if (previous.projects && !projects) throw new Error('Project demo data must also be restored when resetting employees.')
  const data = { ...addSampleHistory(createSeedData(), new Date()), ...(projects ? { projects } : {}) }
  if (!isWorkforceData(data)) throw new Error('Could not restore project demo data.')
  writeWorkforce(data)
  return data
}

export function recordTime(employeeNumber: number, action: 'in' | 'out', now: Date = new Date()): WorkforceData {
  const data = readWorkforce()
  const employee = data.employees.find((item) => item.number === employeeNumber)
  if (!employee?.active) throw new Error('The employee number is unknown or inactive.')
  const open = data.entries.find((entry) => entry.employeeNumber === employeeNumber && !entry.timeOut)
  if (action === 'in' && open) throw new Error('Time in has already been recorded for the open shift.')
  if (action === 'out' && !open) throw new Error('There is no open shift to time out.')
  const timestamp = now.toISOString()
  if (open && timestamp < open.timeIn) throw new Error('Time out cannot be earlier than time in.')
  const entries = action === 'in'
    ? [...data.entries, { id: crypto.randomUUID(), employeeNumber, timeIn: timestamp }]
    : data.entries.map((entry) => entry.id === open?.id ? { ...entry, timeOut: timestamp } : entry)
  const next = { ...data, entries }
  writeWorkforce(next)
  return next
}
