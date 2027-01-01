export const DEPARTMENTS = ['Engineering', 'Procurement', 'Construction', 'Maintenance', 'Safety', 'Administration'] as const
export type Department = (typeof DEPARTMENTS)[number]

export interface Employee {
  number: number
  firstName: string
  lastName: string
  department: Department
  position: string
  active: boolean
}

export interface TimeEntry {
  id: string
  employeeNumber: number
  timeIn: string
  timeOut?: string
  source?: 'sample'
}

export interface OmorsonProject {
  id: string
  name: string
  startDate: string
  endDate: string
  materials: { materialId: string; quantity: number }[]
  assignments: { employeeNumber: number; offsiteDates: string[] }[]
}

export interface WorkforceData {
  version: 1
  employees: Employee[]
  entries: TimeEntry[]
  sampleHistorySeeded?: true
  projects?: OmorsonProject[]
}

export type DemoSession = { role: 'admin' } | { role: 'employee'; employeeNumber: number }
