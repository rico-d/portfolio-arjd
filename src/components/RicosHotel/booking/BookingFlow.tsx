import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { HOTEL_CONFIG } from '../config'
import { roomTypes } from '../seed'
import { createHotelService } from '../services/hotelServiceFactory'
import { formatPhp } from '../public/utils'
import type {
  CreateBookingResponse,
  DemoOutboxMessage,
  GuestDetails,
  MockPaymentOutcome,
  RoomSearchCriteria,
} from '../types'
import Metadata from '../public/Metadata'

const hotelService = createHotelService()

function defaultCriteria(): RoomSearchCriteria {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const afterStay = new Date(tomorrow)
  afterStay.setDate(afterStay.getDate() + 3)
  return {
    checkIn: tomorrow.toISOString().slice(0, 10),
    checkOut: afterStay.toISOString().slice(0, 10),
    adults: 2,
    children: 0,
    roomQuantity: 1,
    seniorCitizen: false,
    pwd: false,
  }
}

export function BookingFlow() {
  const { roomSlug } = useParams()
  const room = roomTypes.find((item) => item.slug === roomSlug)
  const [criteria, setCriteria] = useState(defaultCriteria)
  const [guest, setGuest] = useState<GuestDetails>({
    name: '',
    email: '',
    phone: '',
    notes: '',
  })
  const [hold, setHold] = useState<CreateBookingResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [outcome, setOutcome] = useState<MockPaymentOutcome>('success')

  if (!room) {
    return (
      <section className="hotel-page hotel-page--empty">
        <h1>Room unavailable</h1>
        <Link className="hotel-button" to="/ricos-hotel/rooms">Browse rooms</Link>
      </section>
    )
  }

  const updateGuest = (field: keyof GuestDetails, value: string) => {
    setGuest((current) => ({ ...current, [field]: value }))
  }

  const createHold = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const next = await hotelService.createHold({
        roomTypeId: room.id,
        criteria,
      })
      setHold(next)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create the demo hold.')
    } finally {
      setLoading(false)
    }
  }

  const pay = async () => {
    if (!hold) return
    setLoading(true)
    setError(null)
    try {
      const next = await hotelService.processPayment(
        hold.booking.reference,
        hold.managementToken,
        outcome,
        guest,
      )
      setHold(next)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The demo payment failed.')
    } finally {
      setLoading(false)
    }
  }

  const image = HOTEL_CONFIG.images[room.image]
  return (
    <>
      <Metadata title={`Book ${room.name}`} description={`Guest checkout for the fictional ${room.name}.`} />
      <section className="hotel-booking">
        <div className="hotel-booking__room">
          <img src={image.src} alt={image.alt} width={image.width} height={image.height} />
          <p className="hotel-kicker">Guest checkout</p>
          <h1>{room.name}</h1>
          <p>{room.description}</p>
        </div>

        {!hold && (
          <form className="hotel-form hotel-booking__form" onSubmit={createHold}>
            <h2>Stay and guest details</h2>
            <div className="hotel-form__grid">
              <label>Check-in<input type="date" value={criteria.checkIn} onChange={(event) => setCriteria((current) => ({ ...current, checkIn: event.target.value }))} required /></label>
              <label>Check-out<input type="date" value={criteria.checkOut} onChange={(event) => setCriteria((current) => ({ ...current, checkOut: event.target.value }))} required /></label>
              <label>Adults<input type="number" min="1" max="8" value={criteria.adults} onChange={(event) => setCriteria((current) => ({ ...current, adults: Number(event.target.value) }))} required /></label>
              <label>Children<input type="number" min="0" max="8" value={criteria.children} onChange={(event) => setCriteria((current) => ({ ...current, children: Number(event.target.value) }))} /></label>
              <label>Rooms<input type="number" min="1" max="2" value={criteria.roomQuantity} onChange={(event) => setCriteria((current) => ({ ...current, roomQuantity: Number(event.target.value) }))} required /></label>
            </div>
            <fieldset className="hotel-booking__benefits">
              <legend>Demonstration benefit</legend>
              <label><input type="checkbox" checked={criteria.seniorCitizen} onChange={(event) => setCriteria((current) => ({ ...current, seniorCitizen: event.target.checked }))} /> Senior citizen</label>
              <label><input type="checkbox" checked={criteria.pwd} onChange={(event) => setCriteria((current) => ({ ...current, pwd: event.target.checked }))} /> PWD</label>
            </fieldset>
            <div className="hotel-form__grid">
              <label>Name<input value={guest.name} onChange={(event) => updateGuest('name', event.target.value)} required /></label>
              <label>Email<input type="email" value={guest.email} onChange={(event) => updateGuest('email', event.target.value)} required /></label>
              <label>Phone<input value={guest.phone} onChange={(event) => updateGuest('phone', event.target.value)} required /></label>
            </div>
            <label>Notes<textarea value={guest.notes} onChange={(event) => updateGuest('notes', event.target.value)} /></label>
            {error && <p className="hotel-booking__error" role="alert">{error}</p>}
            <button className="hotel-button" type="submit" disabled={loading}>{loading ? 'Creating hold...' : 'Create 15-minute hold'}</button>
          </form>
        )}

        {hold && hold.booking.status !== 'confirmed' && hold.booking.status !== 'cancelled' && (
          <section className="hotel-form hotel-booking__form" aria-label="Mock payment">
            <h2>Payment demo</h2>
            <p>Hold expires {new Date(hold.booking.holdExpiresAt).toLocaleTimeString('en-PH', { timeZone: HOTEL_CONFIG.timezone })} Manila time.</p>
            <dl className="hotel-price-breakdown" aria-label="Booking quote">
              <div><dt>{hold.booking.price.nights} night(s)</dt><dd>{formatPhp(hold.booking.price.roomSubtotalCentavos)}</dd></div>
              <div><dt>Service charge</dt><dd>{formatPhp(hold.booking.price.serviceChargeCentavos)}</dd></div>
              <div><dt>VAT included</dt><dd>{formatPhp(hold.booking.price.vatCentavos)}</dd></div>
              {hold.booking.price.statutoryDiscountCentavos > 0 && <div><dt>{hold.booking.price.statutoryLabel}</dt><dd>-{formatPhp(hold.booking.price.statutoryDiscountCentavos)}</dd></div>}
              <div className="hotel-price-breakdown__total"><dt>Total</dt><dd>{formatPhp(hold.booking.price.totalCentavos)}</dd></div>
            </dl>
            <label>Mock result
              <select value={outcome} onChange={(event) => setOutcome(event.target.value as MockPaymentOutcome)}>
                <option value="success">Success</option>
                <option value="failure">Failure</option>
                <option value="timeout">Timeout</option>
                <option value="duplicate">Duplicate callback</option>
                <option value="late">Late payment after hold expiry</option>
              </select>
            </label>
            {error && <p className="hotel-booking__error" role="alert">{error}</p>}
            <button className="hotel-button" type="button" onClick={pay} disabled={loading}>{loading ? 'Processing...' : 'Run mock payment'}</button>
          </section>
        )}

        {hold && hold.booking.status === 'confirmed' && (
          <section className="hotel-form hotel-booking__success" role="status">
            <p className="hotel-kicker">Booking confirmed</p>
            <h2>{hold.booking.reference}</h2>
            <p>{hold.booking.guest.name}, your fictional stay is confirmed.</p>
            <p>Total: <strong>{formatPhp(hold.booking.price.totalCentavos)}</strong></p>
            <Link className="hotel-button" to={`${hold.managementUrl.split('#')[0]}#${hold.managementToken}`}>Open secure demo link</Link>
          </section>
        )}

        {hold && hold.booking.status === 'cancelled' && (
          <section className="hotel-form hotel-booking__success" role="status">
            <p className="hotel-kicker">Reservation cancelled</p>
            <h2>{hold.booking.reference}</h2>
            <p>No real payment or refund was processed.</p>
          </section>
        )}
      </section>
    </>
  )
}

export function ManageBooking() {
  const { reference } = useParams()
  const [response, setResponse] = useState<CreateBookingResponse | null>(null)
  const [outbox, setOutbox] = useState<DemoOutboxMessage[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = window.location.hash.slice(1)
    if (!reference || !token) {
      setError('A secure booking token is missing.')
      setLoading(false)
      return
    }
    Promise.all([
      hotelService.getBooking(reference, token),
      hotelService.getDemoOutbox(),
    ]).then(([booking, messages]) => {
      setResponse(booking)
      setOutbox(messages)
      if (!booking) setError('The booking reference or secure link is invalid.')
    }).finally(() => setLoading(false))
  }, [reference])

  const cancel = async () => {
    if (!response) return
    setLoading(true)
    try {
      const next = await hotelService.cancelBooking(reference ?? '', response.managementToken)
      setResponse(next)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not cancel the booking.')
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <section className="hotel-page"><p role="status">Loading booking...</p></section>
  if (error) return <section className="hotel-page hotel-page--empty"><h1>Booking unavailable</h1><p role="alert">{error}</p><Link className="hotel-button" to="/ricos-hotel/rooms">Browse rooms</Link></section>
  if (!response) return null

  const booking = response.booking
  return (
    <section className="hotel-manage">
      <Metadata title={`Manage ${booking.reference}`} description="Secure demo booking management." />
      <p className="hotel-kicker">Demo manage link</p>
      <h1>{booking.reference}</h1>
      <dl className="hotel-manage__details">
        <div><dt>Status</dt><dd>{booking.status.replace('_', ' ')}</dd></div>
        <div><dt>Room</dt><dd>{booking.roomName}</dd></div>
        <div><dt>Stay</dt><dd>{booking.criteria.checkIn} to {booking.criteria.checkOut}</dd></div>
        <div><dt>Total</dt><dd>{formatPhp(booking.price.totalCentavos)}</dd></div>
      </dl>
      {['on_hold', 'pending_payment', 'confirmed'].includes(booking.status) && (
        <button className="hotel-button hotel-button--outline" type="button" onClick={cancel} disabled={loading}>Cancel fictional booking</button>
      )}
      <section className="hotel-manage__outbox" aria-labelledby="demo-outbox-heading">
        <h2 id="demo-outbox-heading">Demo notification outbox</h2>
        {outbox.filter((message) => message.bookingReference === booking.reference).map((message) => (
          <article key={message.id}>
            <h3>{message.subject}</h3>
            <p>{message.body}</p>
          </article>
        ))}
        {outbox.filter((message) => message.bookingReference === booking.reference).length === 0 && (
          <p>No notification has been generated yet.</p>
        )}
      </section>
    </section>
  )
}
