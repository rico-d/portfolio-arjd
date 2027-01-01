import { HOTEL_CONFIG } from '../config'
import type { PriceBreakdown, RoomSearchCriteria, RoomType } from '../types'
import { getStayNights } from './availability'

export function roundCentavos(value: number): number {
  return Math.round(value)
}

export function calculatePhQuote(
  room: RoomType,
  criteria: RoomSearchCriteria,
): PriceBreakdown {
  const nights = getStayNights(criteria.checkIn, criteria.checkOut)
  const roomSubtotalCentavos = room.nightlyRateCentavos
    * criteria.roomQuantity
    * nights

  const vatCentavos = roundCentavos(roomSubtotalCentavos * HOTEL_CONFIG.vatRate / (1 + HOTEL_CONFIG.vatRate))
  const serviceChargeCentavos = roundCentavos(roomSubtotalCentavos * HOTEL_CONFIG.serviceCharge)
  const eligible = criteria.seniorCitizen || criteria.pwd
  const guestCount = criteria.adults + criteria.children

  let statutoryDiscountCentavos = 0
  let vatExemptionCentavos = 0
  let statutoryLabel: string | null = null

  if (eligible && guestCount > 0) {
    // A guest who is both senior and PWD receives one statutory benefit, applied once.
    const eligibleShare = 1 / guestCount
    const netShare = (roomSubtotalCentavos - vatCentavos) * eligibleShare
    statutoryDiscountCentavos = roundCentavos(netShare * 0.20)
    vatExemptionCentavos = roundCentavos(vatCentavos * eligibleShare)
    statutoryLabel = criteria.seniorCitizen && criteria.pwd
      ? 'Senior citizen and PWD benefit applied once'
      : criteria.seniorCitizen
        ? 'Senior citizen benefit'
        : 'PWD benefit'
  }

  const totalCentavos = roomSubtotalCentavos
    + serviceChargeCentavos
    - statutoryDiscountCentavos
    - vatExemptionCentavos

  return {
    nights,
    roomSubtotalCentavos,
    serviceChargeCentavos,
    vatCentavos,
    statutoryDiscountCentavos: statutoryDiscountCentavos + vatExemptionCentavos,
    promoDiscountCentavos: 0,
    totalCentavos,
    statutoryLabel,
  }
}
