import { getMockAvailableRooms, validateStay } from '../domain/availability'
import { calculatePhQuote } from '../domain/pricing'
import { roomTypes } from '../seed'
import type { HotelService } from './HotelService'
import type {
  Booking,
  CreateBookingResponse,
  CreateHoldRequest,
  DemoOutboxMessage,
  GuestDetails,
  MockPaymentOutcome,
  RoomSearchCriteria,
  RoomSearchResponse,
} from '../types'
import { canTransitionBooking } from '../domain/lifecycle'

function toManilaDateIso(date: Date): string {
  const manila = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(manila.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function createMockHotelService(now: () => Date = () => new Date()): HotelService {
  const bookings = new Map<string, Booking>()
  const managementTokens = new Map<string, string>()
  const outbox: DemoOutboxMessage[] = []
  let sequence = 0

  const makeReference = () => {
    sequence += 1
    return `RH${String(100000 + sequence)}`
  }

  const makeToken = () => {
    const values = new Uint32Array(4)
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(values)
      return Array.from(values, (value) => value.toString(16).padStart(8, '0')).join('')
    }
    return `${Date.now().toString(16)}${sequence.toString(16)}`
  }

  const requireBooking = (reference: string, token: string): Booking => {
    const booking = bookings.get(reference)
    if (!booking || managementTokens.get(reference) !== token) {
      throw new Error('The booking reference or secure link is invalid.')
    }
    if (booking.status !== 'confirmed' && new Date(booking.holdExpiresAt).getTime() < now().getTime()) {
      if (canTransitionBooking(booking.status, 'expired')) {
        booking.status = 'expired'
        booking.updatedAt = now().toISOString()
        booking.statusHistory.push({ status: 'expired', at: booking.updatedAt })
      }
    }
    return booking
  }

  const transition = (booking: Booking, status: Booking['status']) => {
    if (!canTransitionBooking(booking.status, status)) {
      throw new Error(`Cannot change booking status from ${booking.status} to ${status}.`)
    }
    booking.status = status
    booking.updatedAt = now().toISOString()
    booking.statusHistory.push({ status, at: booking.updatedAt })
  }

  const responseFor = (booking: Booking, token: string): CreateBookingResponse => ({
    booking,
    managementToken: token,
    managementUrl: `/ricos-hotel/manage/${booking.reference}#${token}`,
  })

  return {
    async searchRooms(criteria: RoomSearchCriteria): Promise<RoomSearchResponse> {
      await new Promise((resolve) => window.setTimeout(resolve, 180))
      const today = toManilaDateIso(now())
      const availability = validateStay(criteria, today)
      if (!availability.valid) throw new Error(availability.message ?? 'Invalid stay.')

      const results = roomTypes
        .map((room) => ({
          room,
          availableRooms: getMockAvailableRooms(room, criteria),
          price: calculatePhQuote(room, criteria),
        }))
        .filter((result) => result.availableRooms >= criteria.roomQuantity)

      return {
        criteria,
        results,
        quotedAt: now().toISOString(),
      }
    },
    async createHold(request: CreateHoldRequest): Promise<CreateBookingResponse> {
      await new Promise((resolve) => window.setTimeout(resolve, 180))
      const today = toManilaDateIso(now())
      const availability = validateStay(request.criteria, today)
      if (!availability.valid) throw new Error(availability.message ?? 'Invalid stay.')

      const room = roomTypes.find((item) => item.id === request.roomTypeId)
      if (!room) throw new Error('The selected room type is unavailable.')
      if (!roomFitsMockInventory(room, request.criteria)) {
        throw new Error('Not enough fictional room inventory remains.')
      }

      const token = makeToken()
      const createdAt = now().toISOString()
      const booking: Booking = {
        reference: makeReference(),
        status: 'on_hold',
        roomTypeId: room.id,
        roomName: room.name,
        criteria: request.criteria,
        guest: { name: '', email: '', phone: '', notes: '' },
        price: calculatePhQuote(room, request.criteria),
        holdExpiresAt: new Date(now().getTime() + 15 * 60 * 1000).toISOString(),
        managementTokenHash: 'demo-only-browser-hash',
        createdAt,
        updatedAt: createdAt,
        statusHistory: [{ status: 'on_hold', at: createdAt }],
      }
      bookings.set(booking.reference, booking)
      managementTokens.set(booking.reference, token)
      return responseFor(booking, token)
    },
    async getBooking(reference: string, token: string): Promise<CreateBookingResponse | null> {
      const booking = bookings.get(reference)
      if (!booking || managementTokens.get(reference) !== token) return null
      return responseFor(requireBooking(reference, token), token)
    },
    async processPayment(
      reference: string,
      token: string,
      outcome: MockPaymentOutcome,
      guest?: GuestDetails,
    ): Promise<CreateBookingResponse> {
      await new Promise((resolve) => window.setTimeout(resolve, 220))
      const booking = requireBooking(reference, token)
      if (guest) booking.guest = guest
      if (outcome === 'success') {
        if (booking.status !== 'confirmed') {
          if (booking.status === 'on_hold') transition(booking, 'pending_payment')
          if (booking.status === 'pending_payment') transition(booking, 'confirmed')
          outbox.unshift({
            id: `outbox-${booking.reference}`,
            bookingReference: booking.reference,
            kind: 'booking_confirmation',
            subject: `Booking confirmed: ${booking.reference}`,
            body: `${booking.guest.name || 'Demo guest'}, your fictional stay at Rico’s Hotel is confirmed. No real payment was taken.`,
            createdAt: now().toISOString(),
          })
        }
      } else if (outcome === 'duplicate') {
        if (booking.status !== 'confirmed') {
          throw new Error('Duplicate callback has no prior confirmed payment.')
        }
        outbox.unshift({
          id: `duplicate-${booking.reference}-${outbox.length}`,
          bookingReference: booking.reference,
          kind: 'booking_confirmation',
          subject: `Duplicate callback ignored: ${booking.reference}`,
          body: 'The repeated provider event was harmlessly ignored. The booking remains confirmed.',
          createdAt: now().toISOString(),
        })
      } else if (outcome === 'late') {
        throw new Error('Late payment entered the exception queue. Stock was not confirmed automatically.')
      } else if (outcome === 'failure') {
        if (booking.status === 'on_hold') transition(booking, 'pending_payment')
        outbox.unshift({
          id: `failed-${booking.reference}-${outbox.length}`,
          bookingReference: booking.reference,
          kind: 'payment_failed',
          subject: `Demo payment failed: ${booking.reference}`,
          body: 'The mock payment failed. Stock remains held until the configured hold expires.',
          createdAt: now().toISOString(),
        })
        throw new Error('Demo payment failed. You can retry while the hold is active.')
      } else {
        if (booking.status === 'on_hold') transition(booking, 'pending_payment')
        throw new Error('Demo payment timed out. The booking remains pending and needs attention.')
      }
      booking.updatedAt = now().toISOString()
      return responseFor(booking, token)
    },
    async cancelBooking(reference: string, token: string): Promise<CreateBookingResponse> {
      const booking = requireBooking(reference, token)
      transition(booking, 'cancelled')
      outbox.unshift({
        id: `cancel-${booking.reference}-${outbox.length}`,
        bookingReference: booking.reference,
        kind: 'cancellation',
        subject: `Booking cancelled: ${booking.reference}`,
        body: 'This fictional reservation was cancelled. No real refund was processed.',
        createdAt: now().toISOString(),
      })
      return responseFor(booking, token)
    },
    async getDemoOutbox(): Promise<DemoOutboxMessage[]> {
      return outbox.map((message) => ({ ...message }))
    },
  }
}

function roomFitsMockInventory(room: { id: string }, criteria: RoomSearchCriteria): boolean {
  const quantities: Record<string, number> = { deluxe: 5, family: 3, suite: 2 }
  return (quantities[room.id] ?? 0) >= criteria.roomQuantity
}

export const mockHotelService = createMockHotelService()
