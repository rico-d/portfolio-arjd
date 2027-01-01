import type { OmorsonProject } from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isProjectDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isMaterialAssignment(value: unknown): value is OmorsonProject['materials'][number] {
  return isRecord(value) && typeof value.materialId === 'string' && value.materialId.length > 0 &&
    typeof value.quantity === 'number' && Number.isFinite(value.quantity) && value.quantity > 0
}

function isAssignment(value: unknown, startDate: string, endDate: string): value is OmorsonProject['assignments'][number] {
  return isRecord(value) && Number.isInteger(value.employeeNumber) &&
    Number(value.employeeNumber) >= 1 && Number(value.employeeNumber) <= 50 && Array.isArray(value.offsiteDates) &&
    value.offsiteDates.every((date: unknown) => isProjectDate(date) && date >= startDate && date <= endDate) &&
    new Set(value.offsiteDates).size === value.offsiteDates.length
}

export function isProject(value: unknown): value is OmorsonProject {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id.trim() ||
      typeof value.name !== 'string' || !value.name.trim() ||
      !isProjectDate(value.startDate) || !isProjectDate(value.endDate) || value.endDate < value.startDate ||
      !Array.isArray(value.materials) || !Array.isArray(value.assignments)) return false
  const { startDate, endDate, materials, assignments } = value
  if (!materials.every(isMaterialAssignment) ||
      !assignments.every((item: unknown): item is OmorsonProject['assignments'][number] => isAssignment(item, startDate, endDate))) return false
  return new Set(materials.map((item) => item.materialId)).size === materials.length &&
    new Set(assignments.map((item) => item.employeeNumber)).size === assignments.length
}
