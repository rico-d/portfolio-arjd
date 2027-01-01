const crypto = require('node:crypto')
const { Pool } = require('pg')

const roomTypes = {
  deluxe: { id: 'deluxe', name: 'Deluxe Room', occupancyLimit: 2, nightlyRateCentavos: 780000 },
  family: { id: 'family', name: 'Family Room', occupancyLimit: 4, nightlyRateCentavos: 980000 },
  suite: { id: 'suite', name: 'Suite', occupancyLimit: 3, nightlyRateCentavos: 1450000 },
}
const inventory = { deluxe: 5, family: 3, suite: 2 }

function nights(start, end) {
  const startDate = new Date(`${start}T00:00:00Z`)
  const endDate = new Date(`${end}T00:00:00Z`)
  return Math.round((endDate - startDate) / 86400000)
}

function quote(room, criteria) {
  const stayNights = nights(criteria.checkIn, criteria.checkOut)
  const subtotal = room.nightlyRateCentavos * criteria.roomQuantity * stayNights
  const vat = Math.round(subtotal * 0.12 / 1.12)
  const serviceCharge = Math.round(subtotal * 0.10)
  const statutory = (criteria.seniorCitizen || criteria.pwd)
    ? Math.round(((subtotal - vat) / Math.max(1, criteria.adults + criteria.children)) * 0.20)
    : 0
  return {
    nights: stayNights,
    roomSubtotalCentavos: subtotal,
    serviceChargeCentavos: serviceCharge,
    vatCentavos: vat,
    statutoryDiscountCentavos: statutory,
    promoDiscountCentavos: 0,
    totalCentavos: subtotal + serviceCharge - statutory,
  }
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

class MemoryHotelRepository {
  constructor(clock = () => new Date()) {
    this.clock = clock
    this.bookings = new Map()
    this.tokens = new Map()
    this.available = { ...inventory }
  }

  async search(criteria) {
    if (nights(criteria.checkIn, criteria.checkOut) < 1) throw httpError(400, 'Check-out must be after check-in.')
    return Object.values(roomTypes)
      .filter((room) => (criteria.adults + criteria.children) <= room.occupancyLimit * criteria.roomQuantity)
      .filter((room) => this.available[room.id] >= criteria.roomQuantity)
      .map((room) => ({ room, availableRooms: this.available[room.id], price: quote(room, criteria) }))
  }

  async createHold({ roomTypeId, criteria }) {
    for (const booking of this.bookings.values()) {
      if (['on_hold', 'pending_payment'].includes(booking.status)
        && new Date(booking.holdExpiresAt).getTime() < this.clock().getTime()) {
        booking.status = 'expired'
        booking.updatedAt = this.clock().toISOString()
        this.available[booking.roomTypeId] += booking.criteria.roomQuantity
      }
    }
    const room = roomTypes[roomTypeId]
    if (!room) throw httpError(404, 'The selected room type is unavailable.')
    if (this.available[room.id] < criteria.roomQuantity) throw httpError(409, 'Not enough room inventory remains.')
    this.available[room.id] -= criteria.roomQuantity
    const reference = `RH${String(100000 + this.bookings.size + 1)}`
    const token = crypto.randomBytes(32).toString('base64url')
    const createdAt = this.clock().toISOString()
    const booking = {
      reference,
      status: 'on_hold',
      roomTypeId: room.id,
      roomName: room.name,
      criteria,
      guest: { name: '', email: '', phone: '', notes: '' },
      price: quote(room, criteria),
      holdExpiresAt: new Date(this.clock().getTime() + 15 * 60 * 1000).toISOString(),
      managementTokenHash: 'server-only-token-hash-placeholder',
      createdAt,
      updatedAt: createdAt,
      statusHistory: [{ status: 'on_hold', at: createdAt }],
    }
    this.bookings.set(reference, booking)
    this.tokens.set(reference, token)
    return { booking, managementToken: token }
  }

  async getBooking(reference, token) {
    if (this.tokens.get(reference) !== token) return null
    return this.bookings.get(reference) || null
  }

  async processPayment(reference, token, outcome, guest) {
    if (this.tokens.get(reference) !== token) return null
    const booking = this.bookings.get(reference)
    if (!booking) return null
    if (['on_hold', 'pending_payment'].includes(booking.status)
      && new Date(booking.holdExpiresAt).getTime() < this.clock().getTime()) {
      booking.status = 'expired'
      booking.updatedAt = this.clock().toISOString()
      booking.statusHistory.push({ status: 'expired', at: booking.updatedAt })
      this.available[booking.roomTypeId] += booking.criteria.roomQuantity
      throw httpError(410, 'The booking hold has expired.')
    }
    if (guest) booking.guest = guest
    if (outcome === 'duplicate') {
      return booking.status === 'confirmed'
        ? booking
        : (() => { throw httpError(409, 'Duplicate callback has no prior confirmed payment.') })()
    }
    if (outcome === 'late') {
      throw httpError(422, 'Late payment is in the exception queue. Stock was not confirmed.')
    }
    if (outcome === 'success') {
      if (booking.status === 'on_hold') {
        booking.status = 'pending_payment'
        booking.statusHistory.push({ status: 'pending_payment', at: this.clock().toISOString() })
      }
      if (booking.status === 'pending_payment') {
        booking.status = 'confirmed'
        booking.statusHistory.push({ status: 'confirmed', at: this.clock().toISOString() })
      }
    } else if (outcome === 'failure') {
      throw httpError(402, 'Demo payment failed.')
    } else {
      throw httpError(504, 'Demo payment timed out.')
    }
    return booking
  }

  async cancel(reference, token) {
    if (this.tokens.get(reference) !== token) return null
    const booking = this.bookings.get(reference)
    if (!booking) return null
    if (!['on_hold', 'pending_payment', 'confirmed'].includes(booking.status)) throw httpError(409, 'This booking cannot be cancelled.')
    if (booking.status !== 'confirmed') this.available[booking.roomTypeId] += booking.criteria.roomQuantity
    booking.status = 'cancelled'
    booking.updatedAt = this.clock().toISOString()
    booking.statusHistory.push({ status: 'cancelled', at: booking.updatedAt })
    return booking
  }
}

class PostgresHotelRepository {
  constructor(connectionString) {
    this.pool = new Pool({ connectionString })
  }

  async releaseExpiredHolds(now = new Date()) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const expired = await client.query(
        `SELECT reference, room_type_id, room_quantity, check_in, check_out
         FROM hotel_bookings
         WHERE status IN ('on_hold','pending_payment')
           AND hold_expires_at IS NOT NULL
           AND hold_expires_at <= $1
         FOR UPDATE`,
        [now],
      )
      for (const booking of expired.rows) {
        const dates = []
        const start = new Date(`${typeof booking.check_in === 'string' ? booking.check_in : booking.check_in.toISOString().slice(0, 10)}T00:00:00Z`)
        const end = new Date(`${typeof booking.check_out === 'string' ? booking.check_out : booking.check_out.toISOString().slice(0, 10)}T00:00:00Z`)
        for (let cursor = start; cursor < end; cursor = new Date(cursor.getTime() + 86400000)) {
          dates.push(cursor.toISOString().slice(0, 10))
        }
        await client.query(
          `UPDATE hotel_inventory_days
           SET held = GREATEST(held - $1, 0)
           WHERE room_type_id = $2 AND stay_date = ANY($3::date[])`,
          [booking.room_quantity, booking.room_type_id, dates],
        )
        await client.query(
          `UPDATE hotel_bookings SET status = 'expired', updated_at = NOW()
           WHERE reference = $1`,
          [booking.reference],
        )
        await client.query(
          `INSERT INTO hotel_status_history (booking_reference, status) VALUES ($1, 'expired')`,
          [booking.reference],
        )
      }
      await client.query('COMMIT')
      return expired.rowCount
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async search(criteria) {
    const result = await this.pool.query(
      `SELECT rt.id, rt.slug, rt.name, rt.occupancy_limit AS "occupancyLimit",
              rt.nightly_rate_centavos AS "nightlyRateCentavos"
       FROM hotel_room_types rt
       WHERE rt.occupancy_limit * $1 >= $2`,
      [criteria.roomQuantity, criteria.adults + criteria.children],
    )
    return result.rows.map((room) => ({
      room,
      availableRooms: inventory[room.id] ?? 0,
      price: quote(room, criteria),
    })).filter((item) => item.availableRooms >= criteria.roomQuantity)
  }

  async createHold({ roomTypeId, criteria }) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const stayNights = nights(criteria.checkIn, criteria.checkOut)
      if (stayNights < 1) throw httpError(400, 'Check-out must be after check-in.')

      const dates = []
      for (let index = 0; index < stayNights; index++) {
        const date = new Date(`${criteria.checkIn}T00:00:00Z`)
        date.setUTCDate(date.getUTCDate() + index)
        dates.push(date.toISOString().slice(0, 10))
      }

      const locked = await client.query(
        `SELECT room_type_id, stay_date
         FROM hotel_inventory_days
         WHERE room_type_id = $1 AND stay_date = ANY($2::date[])
         ORDER BY room_type_id, stay_date
         FOR UPDATE`,
        [roomTypeId, dates],
      )
      if (locked.rowCount !== dates.length) throw httpError(409, 'No inventory exists for one or more stay dates.')

      const update = await client.query(
        `UPDATE hotel_inventory_days
         SET held = held + $1
         WHERE room_type_id = $2
           AND stay_date = ANY($3::date[])
           AND total - blocked - held - sold >= $1`,
        [criteria.roomQuantity, roomTypeId, dates],
      )
      if (update.rowCount !== dates.length) throw httpError(409, 'Not enough room inventory remains.')

      const room = await client.query(
        `SELECT id, slug, name, occupancy_limit AS "occupancyLimit",
                nightly_rate_centavos AS "nightlyRateCentavos"
         FROM hotel_room_types WHERE id = $1`,
        [roomTypeId],
      )
      if (!room.rowCount) throw httpError(404, 'The selected room type is unavailable.')

      const token = crypto.randomBytes(32).toString('base64url')
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
      const reference = `RH${crypto.randomBytes(4).toString('hex').toUpperCase()}`
      const booking = {
        reference,
        status: 'on_hold',
        roomTypeId,
        roomName: room.rows[0].name,
        criteria,
        guest: { name: '', email: '', phone: '', notes: '' },
        price: quote(room.rows[0], criteria),
        holdExpiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        managementTokenHash: tokenHash,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        statusHistory: [{ status: 'on_hold', at: new Date().toISOString() }],
      }
      await client.query(
        `INSERT INTO hotel_bookings
         (reference, room_type_id, status, check_in, check_out, room_quantity, adults, children,
          price_snapshot, hold_expires_at, management_token_hash)
         VALUES ($1,$2,'on_hold',$3,$4,$5,$6,$7,$8,$9,$10)`,
        [reference, roomTypeId, criteria.checkIn, criteria.checkOut, criteria.roomQuantity,
          criteria.adults, criteria.children, JSON.stringify(booking.price), booking.holdExpiresAt, tokenHash],
      )
      await client.query('COMMIT')
      return { booking, managementToken: token }
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async getBooking(reference, token) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
    const result = await this.pool.query(
      `SELECT b.*, rt.name AS room_name,
              b.price_snapshot AS price
       FROM hotel_bookings b
       JOIN hotel_room_types rt ON rt.id = b.room_type_id
       WHERE b.reference = $1 AND b.management_token_hash = $2`,
      [reference, tokenHash],
    )
    if (!result.rowCount) return null
    return mapPostgresBooking(result.rows[0])
  }

  async processPayment(reference, token, outcome, guest) {
    if (outcome === 'duplicate') {
      const booking = await this.getBooking(reference, token)
      if (!booking) return null
      if (booking.status !== 'confirmed') throw httpError(409, 'Duplicate callback has no prior confirmed payment.')
      return booking
    }
    if (outcome === 'late') throw httpError(422, 'Late payment is in the exception queue. Stock was not confirmed.')
    if (outcome !== 'success') {
      throw httpError(outcome === 'failure' ? 402 : 504,
        outcome === 'failure' ? 'Demo payment failed.' : 'Demo payment timed out.')
    }
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
      const result = await client.query(
        `SELECT b.*, rt.name AS room_name
         FROM hotel_bookings b
         JOIN hotel_room_types rt ON rt.id = b.room_type_id
         WHERE b.reference = $1 AND b.management_token_hash = $2
         FOR UPDATE`,
        [reference, tokenHash],
      )
      if (!result.rowCount) return null
      const booking = mapPostgresBooking(result.rows[0])
      if (booking.status !== 'confirmed') {
        const nextStatus = booking.status === 'on_hold' ? 'pending_payment' : booking.status
        await client.query(
          `UPDATE hotel_bookings
           SET status = 'pending_payment', updated_at = NOW()
           WHERE reference = $1`,
          [reference],
        )
        await client.query(
          `INSERT INTO hotel_status_history (booking_reference, status) VALUES ($1, 'pending_payment')`,
          [reference],
        )
        await client.query(
          `UPDATE hotel_bookings
           SET status = 'confirmed', updated_at = NOW()
           WHERE reference = $1`,
          [reference],
        )
        await client.query(
          `INSERT INTO hotel_status_history (booking_reference, status) VALUES ($1, 'confirmed')`,
          [reference],
        )
        booking.status = 'confirmed'
        void nextStatus
      }
      if (guest) booking.guest = guest
      await client.query('COMMIT')
      return booking
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async cancel(reference, token) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
    const result = await this.pool.query(
      `UPDATE hotel_bookings
       SET status = 'cancelled', updated_at = NOW()
       WHERE reference = $1
         AND management_token_hash = $2
         AND status IN ('on_hold','pending_payment','confirmed')
       RETURNING *`,
      [reference, tokenHash],
    )
    if (!result.rowCount) return null
    await this.pool.query(
      `INSERT INTO hotel_status_history (booking_reference, status) VALUES ($1, 'cancelled')`,
      [reference],
    )
    return mapPostgresBooking(result.rows[0])
  }
}

function mapPostgresBooking(row) {
  return {
    reference: row.reference,
    status: row.status,
    roomTypeId: row.room_type_id,
    roomName: row.room_name,
    criteria: {
      checkIn: typeof row.check_in === 'string' ? row.check_in : row.check_in.toISOString().slice(0, 10),
      checkOut: typeof row.check_out === 'string' ? row.check_out : row.check_out.toISOString().slice(0, 10),
      adults: row.adults,
      children: row.children,
      roomQuantity: row.room_quantity,
      seniorCitizen: false,
      pwd: false,
    },
    guest: { name: '', email: '', phone: '', notes: '' },
    price: typeof row.price_snapshot === 'string' ? JSON.parse(row.price_snapshot) : row.price_snapshot,
    holdExpiresAt: row.hold_expires_at?.toISOString?.() ?? row.hold_expires_at,
    managementTokenHash: row.management_token_hash,
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
    statusHistory: [{ status: row.status, at: row.updated_at?.toISOString?.() ?? row.updated_at }],
  }
}

module.exports = {
  MemoryHotelRepository,
  PostgresHotelRepository,
  httpError,
}
