import type {
  CreateBookingResponse,
  CreateHoldRequest,
  DemoOutboxMessage,
  GuestDetails,
  MockPaymentOutcome,
  RoomSearchCriteria,
  RoomSearchResponse,
} from '../types'

export interface HotelService {
  searchRooms(criteria: RoomSearchCriteria): Promise<RoomSearchResponse>
  createHold(request: CreateHoldRequest): Promise<CreateBookingResponse>
  getBooking(reference: string, token: string): Promise<CreateBookingResponse | null>
  processPayment(
    reference: string,
    token: string,
    outcome: MockPaymentOutcome,
    guest?: GuestDetails,
  ): Promise<CreateBookingResponse>
  cancelBooking(reference: string, token: string): Promise<CreateBookingResponse>
  getDemoOutbox(): Promise<DemoOutboxMessage[]>
}
