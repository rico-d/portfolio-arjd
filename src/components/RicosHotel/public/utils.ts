import { HOTEL_CONFIG } from '../config'

export function formatPhp(valueCentavos: number) {
  return new Intl.NumberFormat(HOTEL_CONFIG.locale, {
    style: 'currency',
    currency: HOTEL_CONFIG.currency,
    minimumFractionDigits: 0,
  }).format(valueCentavos / 100)
}
