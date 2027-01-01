export type HotelPage =
  | 'home'
  | 'rooms'
  | 'restaurant'
  | 'meetings'
  | 'gallery'
  | 'offers'
  | 'about'
  | 'location'
  | 'contact'
  | 'faqs'
  | 'policies'

export interface HotelConfig {
  name: string
  locale: 'en-PH'
  currency: 'PHP'
  timezone: 'Asia/Manila'
  phoneFormat: '+63'
  vatRate: number
  serviceCharge: number
  demoNotice: string
  images: Record<HotelImageKey, HotelImage>
}

export type HotelImageKey =
  | 'hero'
  | 'facade'
  | 'lobby'
  | 'deluxe'
  | 'family'
  | 'suite'
  | 'dining'
  | 'events'
  | 'pool'

export interface HotelImage {
  src: string
  alt: string
  width: number
  height: number
}

export interface RoomType {
  id: string
  slug: string
  name: string
  eyebrow: string
  description: string
  size: string
  occupancy: number
  beds: string
  nightlyRateCentavos: number
  amenities: string[]
  cancellation: string
  image: HotelImageKey
}

export interface RoomSearchCriteria {
  checkIn: string
  checkOut: string
  adults: number
  children: number
  roomQuantity: number
  seniorCitizen: boolean
  pwd: boolean
}

export interface PriceBreakdown {
  nights: number
  roomSubtotalCentavos: number
  serviceChargeCentavos: number
  vatCentavos: number
  statutoryDiscountCentavos: number
  promoDiscountCentavos: number
  totalCentavos: number
  statutoryLabel: string | null
}

export interface RoomSearchResult {
  room: RoomType
  availableRooms: number
  price: PriceBreakdown
}

export interface RoomSearchResponse {
  criteria: RoomSearchCriteria
  results: RoomSearchResult[]
  quotedAt: string
}

export type BookingStatus =
  | 'draft'
  | 'on_hold'
  | 'pending_payment'
  | 'confirmed'
  | 'checked_in'
  | 'checked_out'
  | 'cancelled'
  | 'no_show'
  | 'expired'

export type MockPaymentOutcome = 'success' | 'failure' | 'timeout' | 'duplicate' | 'late'

export interface GuestDetails {
  name: string
  email: string
  phone: string
  notes: string
}

export interface CreateHoldRequest {
  roomTypeId: string
  criteria: RoomSearchCriteria
}

export interface Booking {
  reference: string
  status: BookingStatus
  roomTypeId: string
  roomName: string
  criteria: RoomSearchCriteria
  guest: GuestDetails
  price: PriceBreakdown
  holdExpiresAt: string
  managementTokenHash: string
  createdAt: string
  updatedAt: string
  statusHistory: Array<{ status: BookingStatus; at: string }>
}

export interface CreateBookingResponse {
  booking: Booking
  managementUrl: string
  managementToken: string
}

export interface DemoOutboxMessage {
  id: string
  bookingReference: string
  kind: 'booking_confirmation' | 'payment_failed' | 'cancellation'
  subject: string
  body: string
  createdAt: string
}

export type HotelAdminRole =
  | 'admin'
  | 'front_desk'
  | 'sales'
  | 'finance'
  | 'content_editor'
  | 'viewer'

export type HotelAdminTab =
  | 'overview'
  | 'reservations'
  | 'inventory'
  | 'reports'
  | 'content'
  | 'enquiries'
  | 'audit'

export interface AdminReservation {
  reference: string
  guest: string
  room: string
  checkIn: string
  checkOut: string
  status: BookingStatus
  grossCentavos: number
  channel: 'Direct' | 'Walk-in'
  reconciliation: 'Reconciled' | 'Pending'
}

export interface AdminEnquiry {
  id: string
  name: string
  subject: string
  owner: string
  status: 'New' | 'In progress' | 'Closed'
}

export interface AdminAuditEvent {
  id: string
  actor: string
  action: string
  at: string
  reason: string
}

export interface ContentSection {
  title: string
  text: string
}

export interface PublicPageContent {
  title: string
  description: string
  eyebrow: string
  heading: string
  intro: string
  sections: ContentSection[]
  image?: HotelImageKey
}
