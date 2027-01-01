import { describe, expect, it } from 'vitest'
import { roomTypes } from '../seed'
import type { RoomSearchCriteria } from '../types'
import { calculatePhQuote } from './pricing'

const criteria: RoomSearchCriteria = {
  checkIn: '2027-01-10',
  checkOut: '2027-01-13',
  adults: 2,
  children: 0,
  roomQuantity: 1,
  seniorCitizen: false,
  pwd: false,
}

describe('Philippine hotel pricing', () => {
  it('uses integer centavos and three check-in-to-check-out nights', () => {
    const quote = calculatePhQuote(roomTypes[0], criteria)
    expect(quote.nights).toBe(3)
    expect(quote.roomSubtotalCentavos).toBe(2340000)
    expect(quote.totalCentavos).toBeGreaterThan(quote.roomSubtotalCentavos)
  })

  it('applies one statutory benefit for a senior or PWD', () => {
    const quote = calculatePhQuote(roomTypes[0], { ...criteria, seniorCitizen: true })
    expect(quote.statutoryLabel).toBe('Senior citizen benefit')
    expect(quote.statutoryDiscountCentavos).toBeGreaterThan(0)
  })

  it('applies the combined senior and PWD status only once', () => {
    const quote = calculatePhQuote(roomTypes[0], {
      ...criteria,
      seniorCitizen: true,
      pwd: true,
    })
    expect(quote.statutoryLabel).toBe('Senior citizen and PWD benefit applied once')
  })

  it('keeps a promo discount at zero in Phase 2', () => {
    expect(calculatePhQuote(roomTypes[0], criteria).promoDiscountCentavos).toBe(0)
  })
})
