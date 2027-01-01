import type { RoomSearchCriteria, RoomType } from '../types'

export interface AvailabilityCheck {
  valid: boolean
  nights: number
  message: string | null
}

export function parseDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) return null
  return date
}

export function getStayNights(checkIn: string, checkOut: string): number {
  const start = parseDateOnly(checkIn)
  const end = parseDateOnly(checkOut)
  if (!start || !end) return 0
  return Math.round((end.getTime() - start.getTime()) / 86400000)
}

export function validateStay(
  criteria: RoomSearchCriteria,
  todayIso: string,
): AvailabilityCheck {
  const start = parseDateOnly(criteria.checkIn)
  const end = parseDateOnly(criteria.checkOut)
  const today = parseDateOnly(todayIso)
  const nights = getStayNights(criteria.checkIn, criteria.checkOut)

  if (!start || !end || !today) {
    return { valid: false, nights: 0, message: 'Choose valid check-in and check-out dates.' }
  }
  if (start.getTime() < today.getTime()) {
    return { valid: false, nights: 0, message: 'Check-in cannot be before today.' }
  }
  if (nights < 1) {
    return { valid: false, nights: 0, message: 'Check-out must be after check-in.' }
  }
  if (criteria.adults < 1) {
    return { valid: false, nights, message: 'Add at least one adult.' }
  }
  if (criteria.children < 0) {
    return { valid: false, nights, message: 'Children cannot be negative.' }
  }
  if (criteria.roomQuantity < 1) {
    return { valid: false, nights, message: 'Choose at least one room.' }
  }
  return { valid: true, nights, message: null }
}

export function roomFitsCriteria(room: RoomType, criteria: RoomSearchCriteria): boolean {
  const guests = criteria.adults + criteria.children
  return guests <= room.occupancy * criteria.roomQuantity
}

export function getMockAvailableRooms(room: RoomType, criteria: RoomSearchCriteria): number {
  if (!roomFitsCriteria(room, criteria)) return 0
  const quantities: Record<string, number> = {
    deluxe: 5,
    family: 3,
    suite: 2,
  }
  const inventory = quantities[room.id] ?? 0
  return inventory >= criteria.roomQuantity ? inventory : 0
}
