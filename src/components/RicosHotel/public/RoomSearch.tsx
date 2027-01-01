import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { HOTEL_CONFIG } from '../config'
import { roomTypes } from '../seed'
import { createHotelService } from '../services/hotelServiceFactory'
import { formatPhp } from './utils'
import type { RoomSearchCriteria, RoomSearchResponse } from '../types'

const service = createHotelService()

function dateOffset(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function RoomSearch() {
  const initial = useMemo<RoomSearchCriteria>(() => ({
    checkIn: dateOffset(7),
    checkOut: dateOffset(10),
    adults: 2,
    children: 0,
    roomQuantity: 1,
    seniorCitizen: false,
    pwd: false,
  }), [])
  const [criteria, setCriteria] = useState(initial)
  const [response, setResponse] = useState<RoomSearchResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateNumber = (field: 'adults' | 'children' | 'roomQuantity', value: string) => {
    setCriteria((current) => ({ ...current, [field]: Number(value) }))
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const next = await service.searchRooms(criteria)
      setResponse(next)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The availability service could not complete your search.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="hotel-search">
      <form className="hotel-search__form" onSubmit={submit}>
        <div className="hotel-search__fields">
          <label>
            Check-in
            <input
              type="date"
              value={criteria.checkIn}
              onChange={(event) => setCriteria((current) => ({ ...current, checkIn: event.target.value }))}
              required
            />
          </label>
          <label>
            Check-out
            <input
              type="date"
              value={criteria.checkOut}
              onChange={(event) => setCriteria((current) => ({ ...current, checkOut: event.target.value }))}
              required
            />
          </label>
          <label>
            Adults
            <input type="number" min="1" max="8" value={criteria.adults} onChange={(event) => updateNumber('adults', event.target.value)} />
          </label>
          <label>
            Children
            <input type="number" min="0" max="8" value={criteria.children} onChange={(event) => updateNumber('children', event.target.value)} />
          </label>
          <label>
            Rooms
            <input type="number" min="1" max="2" value={criteria.roomQuantity} onChange={(event) => updateNumber('roomQuantity', event.target.value)} />
          </label>
        </div>
        <fieldset className="hotel-search__benefits">
          <legend>Statutory benefit (demonstration)</legend>
          <label>
            <input
              type="checkbox"
              checked={criteria.seniorCitizen}
              onChange={(event) => setCriteria((current) => ({ ...current, seniorCitizen: event.target.checked }))}
            />
            Senior citizen
          </label>
          <label>
            <input
              type="checkbox"
              checked={criteria.pwd}
              onChange={(event) => setCriteria((current) => ({ ...current, pwd: event.target.checked }))}
            />
            PWD
          </label>
        </fieldset>
        <button className="hotel-button" type="submit" disabled={loading}>
          {loading ? 'Checking availability...' : 'Search availability'}
        </button>
      </form>

      {loading && <p className="hotel-search__state" role="status">Checking fictional room availability...</p>}
      {error && <p className="hotel-search__state hotel-search__state--error" role="alert">{error}</p>}
      {!loading && !error && response && response.results.length === 0 && (
        <p className="hotel-search__state" role="status">
          No rooms fit this search. Try fewer guests or a different room quantity.
        </p>
      )}
      {!loading && !error && response && response.results.length > 0 && (
        <section className="hotel-room-grid" aria-label="Available room types">
          {response.results.map(({ room, availableRooms, price }) => {
            const image = HOTEL_CONFIG.images[room.image]
            return (
              <article className="hotel-room-card" key={room.id}>
                <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" />
                <div className="hotel-room-card__body">
                  <p className="hotel-kicker">{room.eyebrow}</p>
                  <h2>{room.name}</h2>
                  <p>{room.description}</p>
                  <ul aria-label="Room details">
                    <li>Up to {room.occupancy} guests</li>
                    <li>{room.beds}</li>
                    <li>{availableRooms} available</li>
                  </ul>
                  <dl className="hotel-price-breakdown" aria-label="Price breakdown">
                    <div><dt>{price.nights} night(s) stay</dt><dd>{formatPhp(price.roomSubtotalCentavos)}</dd></div>
                    <div><dt>Service charge</dt><dd>{formatPhp(price.serviceChargeCentavos)}</dd></div>
                    <div><dt>VAT included</dt><dd>{formatPhp(price.vatCentavos)}</dd></div>
                    {price.statutoryDiscountCentavos > 0 && (
                      <div><dt>{price.statutoryLabel}</dt><dd>-{formatPhp(price.statutoryDiscountCentavos)}</dd></div>
                    )}
                    <div className="hotel-price-breakdown__total"><dt>Total</dt><dd>{formatPhp(price.totalCentavos)}</dd></div>
                  </dl>
                  <p className="hotel-room-card__restriction">{room.cancellation}</p>
                  <div className="hotel-room-card__footer">
                    <span><strong>{formatPhp(room.nightlyRateCentavos)}</strong><small>from / night</small></span>
                    <span className="hotel-room-card__links">
                      <Link to={`/ricos-hotel/rooms/${room.slug}`} aria-label={`View ${room.name}`}>View room</Link>
                      <Link to={`/ricos-hotel/book/${room.slug}`} aria-label={`Book ${room.name}`}>Book</Link>
                    </span>
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      )}
      {!loading && !error && !response && (
        <section className="hotel-room-grid" aria-label="Room types">
          {roomTypes.map((room) => {
            const image = HOTEL_CONFIG.images[room.image]
            return (
              <article className="hotel-room-card" key={room.id}>
                <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" />
                <div className="hotel-room-card__body">
                  <p className="hotel-kicker">{room.eyebrow}</p>
                  <h2>{room.name}</h2>
                  <p>{room.description}</p>
                  <ul aria-label="Room details">
                    <li>Up to {room.occupancy} guests</li>
                    <li>{room.beds}</li>
                  </ul>
                  <p className="hotel-room-card__restriction">{room.cancellation}</p>
                  <div className="hotel-room-card__footer">
                    <span><strong>{formatPhp(room.nightlyRateCentavos)}</strong><small>from / night</small></span>
                    <Link to={`/ricos-hotel/rooms/${room.slug}`} aria-label={`View ${room.name}`}>View room</Link>
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}
