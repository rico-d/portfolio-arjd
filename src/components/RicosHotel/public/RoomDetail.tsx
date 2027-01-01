import { Link, useParams } from 'react-router-dom'
import { HOTEL_CONFIG } from '../config'
import { roomTypes } from '../seed'
import Metadata from './Metadata'
import { formatPhp } from './utils'

export default function RoomDetail() {
  const { roomSlug } = useParams()
  const room = roomTypes.find((item) => item.slug === roomSlug)

  if (!room) {
    return (
      <section className="hotel-page hotel-page--empty">
        <Metadata title="Room unavailable" description="This fictional room could not be found." />
        <p className="hotel-kicker">Room not found</p>
        <h1>This room is not in our collection</h1>
        <Link className="hotel-button" to="/ricos-hotel/rooms">Browse rooms</Link>
      </section>
    )
  }

  const image = HOTEL_CONFIG.images[room.image]
  return (
    <>
      <Metadata title={room.name} description={room.description} roomName={room.name} image={image.src} />
      <section className="hotel-room-detail">
        <img src={image.src} alt={image.alt} width={image.width} height={image.height} />
        <div className="hotel-room-detail__copy">
          <p className="hotel-kicker">{room.eyebrow}</p>
          <h1>{room.name}</h1>
          <p className="hotel-room-detail__description">{room.description}</p>
          <dl>
            <div><dt>Size</dt><dd>{room.size}</dd></div>
            <div><dt>Occupancy</dt><dd>Up to {room.occupancy}</dd></div>
            <div><dt>Bed</dt><dd>{room.beds}</dd></div>
          </dl>
          <h2>Amenities</h2>
          <ul>{room.amenities.map((amenity) => <li key={amenity}>{amenity}</li>)}</ul>
          <p className="hotel-room-detail__cancel">{room.cancellation}</p>
          <div className="hotel-room-detail__action">
            <span><strong>{formatPhp(room.nightlyRateCentavos)}</strong><small>from / night</small></span>
            <Link className="hotel-button" to={`/ricos-hotel/book/${room.slug}`}>Book this room</Link>
          </div>
        </div>
      </section>
    </>
  )
}
