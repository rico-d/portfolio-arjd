import { describe, expect, it } from 'vitest'
import { getStayNights, roomFitsCriteria, validateStay } from './availability'
import type { RoomSearchCriteria } from '../types'
import { roomTypes } from '../seed'

const criteria: RoomSearchCriteria = {
  checkIn: '2027-01-10',
  checkOut: '2027-01-13',
  adults: 2,
  children: 0,
  roomQuantity: 1,
  seniorCitizen: false,
  pwd: false,
}

describe('hotel stay availability', () => {
  it('counts nights without including the check-out date', () => {
    expect(getStayNights('2027-01-10', '2027-01-13')).toBe(3)
  })

  it('rejects invalid dates and past check-in', () => {
    expect(validateStay({ ...criteria, checkIn: '2027-02-30' }, '2027-01-01').valid).toBe(false)
    expect(validateStay({ ...criteria, checkIn: '2027-01-09' }, '2027-01-10').valid).toBe(false)
  })

  it('rejects same-day checkout and enforces room occupancy', () => {
    expect(validateStay({ ...criteria, checkOut: '2027-01-10' }, '2027-01-01').valid).toBe(false)
    expect(roomFitsCriteria(roomTypes[0], { ...criteria, adults: 3 })).toBe(false)
  })
})
