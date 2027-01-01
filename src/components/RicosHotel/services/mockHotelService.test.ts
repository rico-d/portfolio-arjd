import { describe, expect, it } from 'vitest'
import { createMockHotelService } from './mockHotelService'
import type { RoomSearchCriteria } from '../types'

describe('mock hotel room search', () => {
  it('returns seeded availability and one quote per available room', async () => {
    const service = createMockHotelService(() => new Date('2027-01-01T00:00:00Z'))
    const criteria: RoomSearchCriteria = {
      checkIn: '2027-01-10',
      checkOut: '2027-01-13',
      adults: 2,
      children: 0,
      roomQuantity: 1,
      seniorCitizen: false,
      pwd: false,
    }

    const response = await service.searchRooms(criteria)
    expect(response.results.length).toBeGreaterThan(0)
    expect(response.results.every((result) => result.availableRooms >= 1)).toBe(true)
  })

  it('rejects an invalid stay with a readable error', async () => {
    const service = createMockHotelService(() => new Date('2027-01-01T00:00:00Z'))
    const criteria: RoomSearchCriteria = {
      checkIn: '2027-01-10',
      checkOut: '2027-01-10',
      adults: 2,
      children: 0,
      roomQuantity: 1,
      seniorCitizen: false,
      pwd: false,
    }

    await expect(service.searchRooms(criteria)).rejects.toThrow('Check-out must be after check-in.')
  })
})

describe('mock hotel booking lifecycle', () => {
  it('creates a hold and confirms a demo payment', async () => {
    const service = createMockHotelService(() => new Date('2027-01-01T00:00:00Z'))
    const criteria: RoomSearchCriteria = {
      checkIn: '2027-01-10',
      checkOut: '2027-01-13',
      adults: 2,
      children: 0,
      roomQuantity: 1,
      seniorCitizen: false,
      pwd: false,
    }

    const held = await service.createHold({ roomTypeId: 'deluxe', criteria })
    expect(held.booking.status).toBe('on_hold')
    expect(held.booking.reference).toMatch(/^RH/)
    expect(held.managementToken.length).toBeGreaterThanOrEqual(16)

    const confirmed = await service.processPayment(
      held.booking.reference,
      held.managementToken,
      'success',
      { name: 'Demo Guest', email: 'demo@example.com', phone: '+63 000', notes: '' },
    )
    expect(confirmed.booking.status).toBe('confirmed')

    const duplicate = await service.processPayment(
      held.booking.reference,
      held.managementToken,
      'success',
    )
    expect(duplicate.booking.status).toBe('confirmed')
  })

  it('exposes failure and timeout outcomes and supports cancellation', async () => {
    const service = createMockHotelService(() => new Date('2027-01-01T00:00:00Z'))
    const criteria: RoomSearchCriteria = {
      checkIn: '2027-01-10',
      checkOut: '2027-01-13',
      adults: 2,
      children: 0,
      roomQuantity: 1,
      seniorCitizen: false,
      pwd: false,
    }
    const held = await service.createHold({ roomTypeId: 'family', criteria })

    await expect(service.processPayment(
      held.booking.reference,
      held.managementToken,
      'failure',
    )).rejects.toThrow('Demo payment failed')
    await expect(service.processPayment(
      held.booking.reference,
      held.managementToken,
      'timeout',
    )).rejects.toThrow('timed out')

    const cancelled = await service.cancelBooking(
      held.booking.reference,
      held.managementToken,
    )
    expect(cancelled.booking.status).toBe('cancelled')
  })

  it('rejects a booking access attempt with a wrong token', async () => {
    const service = createMockHotelService(() => new Date('2027-01-01T00:00:00Z'))
    const held = await service.createHold({
      roomTypeId: 'suite',
      criteria: {
        checkIn: '2027-01-10',
        checkOut: '2027-01-13',
        adults: 2,
        children: 0,
        roomQuantity: 1,
        seniorCitizen: false,
        pwd: false,
      },
    })

    await expect(service.getBooking(held.booking.reference, 'wrong-token')).resolves.toBeNull()
  })
})
