const crypto = require('node:crypto')
const express = require('express')
const { MemoryHotelRepository, httpError } = require('../repositories/hotel/hotelRepository')

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
}

function validateCriteria(body) {
  const criteria = body && typeof body === 'object' ? body : {}
  const adults = Number(criteria.adults)
  const children = Number(criteria.children)
  const roomQuantity = Number(criteria.roomQuantity)
  if (!validDate(criteria.checkIn) || !validDate(criteria.checkOut)) throw httpError(400, 'Choose valid stay dates.')
  if (criteria.checkOut <= criteria.checkIn) throw httpError(400, 'Check-out must be after check-in.')
  if (!Number.isInteger(adults) || adults < 1) throw httpError(400, 'Add at least one adult.')
  if (!Number.isInteger(children) || children < 0) throw httpError(400, 'Children cannot be negative.')
  if (!Number.isInteger(roomQuantity) || roomQuantity < 1) throw httpError(400, 'Choose at least one room.')
  return {
    checkIn: criteria.checkIn,
    checkOut: criteria.checkOut,
    adults,
    children,
    roomQuantity,
    seniorCitizen: Boolean(criteria.seniorCitizen),
    pwd: Boolean(criteria.pwd),
  }
}

function validateGuest(body) {
  const guest = body && typeof body === 'object' ? body : {}
  if (typeof guest.name !== 'string' || guest.name.trim().length < 2) throw httpError(400, 'Enter a guest name.')
  if (typeof guest.email !== 'string' || !guest.email.includes('@')) throw httpError(400, 'Enter a valid email address.')
  if (typeof guest.phone !== 'string' || guest.phone.trim().length < 5) throw httpError(400, 'Enter a valid phone number.')
  return {
    name: guest.name.trim(),
    email: guest.email.trim(),
    phone: guest.phone.trim(),
    notes: typeof guest.notes === 'string' ? guest.notes.slice(0, 500) : '',
  }
}

function createHotelRouter({
  repository = new MemoryHotelRepository(),
  paymentProvider,
  clock = () => new Date(),
} = {}) {
  const router = express.Router()
  const refunds = []
  const exceptions = []

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'hotel', timestamp: clock().toISOString() })
  })

  router.post('/search', asyncRoute(async (req, res) => {
    const criteria = validateCriteria(req.body)
    const results = await repository.search(criteria)
    res.json({ criteria, results, quotedAt: clock().toISOString() })
  }))

  router.post('/holds', asyncRoute(async (req, res) => {
    const roomTypeId = typeof req.body?.roomTypeId === 'string' ? req.body.roomTypeId : ''
    const criteria = validateCriteria(req.body?.criteria)
    const held = await repository.createHold({ roomTypeId, criteria })
    res.status(201).json({
      booking: held.booking,
      managementToken: held.managementToken,
      managementUrl: `/ricos-hotel/manage/${held.booking.reference}#${held.managementToken}`,
    })
  }))

  router.get('/bookings/:reference', asyncRoute(async (req, res) => {
    const token = req.get('x-hotel-management-token')
    if (!token) throw httpError(401, 'A secure booking token is required.')
    const booking = await repository.getBooking(req.params.reference, token)
    if (!booking) throw httpError(404, 'The booking or secure link is invalid.')
    res.json({ booking, managementToken: token, managementUrl: `/ricos-hotel/manage/${booking.reference}#${token}` })
  }))

  router.post('/bookings/:reference/payment', asyncRoute(async (req, res) => {
    const token = req.get('x-hotel-management-token')
    if (!token) throw httpError(401, 'A secure booking token is required.')
    const outcome = req.body?.outcome
    if (!['success', 'failure', 'timeout', 'duplicate', 'late'].includes(outcome)) throw httpError(400, 'Choose a valid demo payment outcome.')
    const guest = validateGuest(req.body?.guest)
    const booking = await repository.processPayment(req.params.reference, token, outcome, guest)
    if (!booking) throw httpError(404, 'The booking or secure link is invalid.')
    res.json({ booking, managementToken: token, managementUrl: `/ricos-hotel/manage/${booking.reference}#${token}` })
  }))

  router.post('/bookings/:reference/cancel', asyncRoute(async (req, res) => {
    const token = req.get('x-hotel-management-token')
    if (!token) throw httpError(401, 'A secure booking token is required.')
    const booking = await repository.cancel(req.params.reference, token)
    if (!booking) throw httpError(404, 'The booking or secure link is invalid.')
    res.json({ booking, managementToken: token, managementUrl: `/ricos-hotel/manage/${booking.reference}#${token}` })
  }))

  router.post('/bookings/:reference/refunds', asyncRoute(async (req, res) => {
    const token = req.get('x-hotel-management-token')
    if (!token) throw httpError(401, 'A secure booking token is required.')
    const booking = await repository.getBooking(req.params.reference, token)
    if (!booking) throw httpError(404, 'The booking or secure link is invalid.')
    const amountCentavos = Number(req.body?.amountCentavos)
    if (!Number.isInteger(amountCentavos) || amountCentavos < 1) throw httpError(400, 'Enter a positive refund amount.')
    if (amountCentavos > booking.price.totalCentavos) throw httpError(400, 'Refund exceeds the booking total.')
    if (!paymentProvider) throw httpError(503, 'A payment provider is not configured.')
    const refund = await paymentProvider.refundPayment({
      paymentId: typeof req.body?.paymentId === 'string' ? req.body.paymentId : `pay_ref_${booking.reference}`,
      amountCentavos,
      authorisedBy: typeof req.body?.actor === 'string' ? req.body.actor : 'demo.finance',
      reason: typeof req.body?.reason === 'string' ? req.body.reason : 'others',
    })
    refunds.push({ bookingReference: booking.reference, ...refund })
    res.status(201).json({ refund, refunds: refunds.filter((item) => item.bookingReference === booking.reference) })
  }))

  router.post('/bookings/:reference/exceptions', asyncRoute(async (req, res) => {
    const booking = await repository.getBooking(
      req.params.reference,
      req.get('x-hotel-management-token') || '',
    )
    if (!booking) throw httpError(404, 'The booking or secure link is invalid.')
    exceptions.push({
      bookingReference: booking.reference,
      kind: typeof req.body?.kind === 'string' ? req.body.kind : 'payment_exception',
      details: typeof req.body?.details === 'string' ? req.body.details : 'No details supplied.',
      createdAt: clock().toISOString(),
    })
    res.status(201).json({ exception: exceptions[exceptions.length - 1] })
  }))

  router.use((_req, res) => {
    res.status(404).json({ error: 'Hotel API route not found.' })
  })

  router.use((error, _req, res, _next) => {
    const status = Number.isInteger(error.status) ? error.status : 500
    res.status(status).json({
      error: status >= 500 ? 'The hotel service could not complete the request.' : error.message,
    })
  })

  return router
}

module.exports = { createHotelRouter, validateCriteria }
