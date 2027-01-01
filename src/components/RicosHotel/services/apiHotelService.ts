import type { HotelService } from './HotelService'
import type {
  CreateBookingResponse,
  CreateHoldRequest,
  DemoOutboxMessage,
  GuestDetails,
  MockPaymentOutcome,
  RoomSearchCriteria,
  RoomSearchResponse,
} from '../types'

function getApiBase() {
  return (import.meta.env.VITE_HOTEL_API_BASE_URL || '').replace(/\/$/, '')
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const base = getApiBase()
  const response = await fetch(`${base}/api/hotel${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  })
  const body = await response.json().catch(() => ({ error: 'The hotel service returned an invalid response.' }))
  if (!response.ok) throw new Error(body.error || 'The hotel service could not complete the request.')
  return body as T
}

export function createApiHotelService(): HotelService {
  return {
    async searchRooms(criteria: RoomSearchCriteria): Promise<RoomSearchResponse> {
      return request<RoomSearchResponse>('/search', {
        method: 'POST',
        body: JSON.stringify(criteria),
      })
    },
    async createHold(requestBody: CreateHoldRequest): Promise<CreateBookingResponse> {
      return request<CreateBookingResponse>('/holds', {
        method: 'POST',
        body: JSON.stringify(requestBody),
      })
    },
    async getBooking(reference: string, token: string): Promise<CreateBookingResponse | null> {
      try {
        return await request<CreateBookingResponse>(`/bookings/${encodeURIComponent(reference)}`, {
          headers: { 'x-hotel-management-token': token },
        })
      } catch (error) {
        if (error instanceof Error && /invalid|not found/i.test(error.message)) return null
        throw error
      }
    },
    async processPayment(
      reference: string,
      token: string,
      outcome: MockPaymentOutcome,
      guest?: GuestDetails,
    ): Promise<CreateBookingResponse> {
      return request<CreateBookingResponse>(`/bookings/${encodeURIComponent(reference)}/payment`, {
        method: 'POST',
        headers: { 'x-hotel-management-token': token },
        body: JSON.stringify({ outcome, guest }),
      })
    },
    async cancelBooking(reference: string, token: string): Promise<CreateBookingResponse> {
      return request<CreateBookingResponse>(`/bookings/${encodeURIComponent(reference)}/cancel`, {
        method: 'POST',
        headers: { 'x-hotel-management-token': token },
      })
    },
    async getDemoOutbox(): Promise<DemoOutboxMessage[]> {
      return []
    },
  }
}
