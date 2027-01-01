import { createApiHotelService } from './apiHotelService'
import { createMockHotelService } from './mockHotelService'
import type { HotelService } from './HotelService'

export function createHotelService(): HotelService {
  return import.meta.env.VITE_HOTEL_API === 'true'
    ? createApiHotelService()
    : createMockHotelService()
}
