import { describe, expect, it } from 'vitest'
import { ALLOWED_BOOKING_TRANSITIONS, canTransitionBooking } from './lifecycle'

describe('hotel booking lifecycle', () => {
  it('allows the standard hold-to-confirmed flow', () => {
    expect(canTransitionBooking('draft', 'on_hold')).toBe(true)
    expect(canTransitionBooking('on_hold', 'pending_payment')).toBe(true)
    expect(canTransitionBooking('pending_payment', 'confirmed')).toBe(true)
  })

  it('rejects invalid and terminal transitions', () => {
    expect(canTransitionBooking('draft', 'confirmed')).toBe(false)
    expect(canTransitionBooking('confirmed', 'on_hold')).toBe(false)
    expect(canTransitionBooking('cancelled', 'confirmed')).toBe(false)
  })

  it('defines all reservation states explicitly', () => {
    expect(Object.keys(ALLOWED_BOOKING_TRANSITIONS)).toHaveLength(9)
  })
})
