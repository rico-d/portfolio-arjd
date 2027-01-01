const assert = require('node:assert/strict')
const express = require('express')
const http = require('node:http')
const { after, before, test } = require('node:test')
const { createHotelRouter } = require('../routes/hotel')
const { MockPaymentProvider } = require('../services/hotel/paymentProvider')

let server
let baseUrl
let paymentProvider

before(async () => {
  const app = express()
  app.use(express.json())
  paymentProvider = new MockPaymentProvider()
  app.use('/api/hotel', createHotelRouter({ paymentProvider }))
  server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/api/hotel`
})

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
})

async function request(path, init = {}) {
  const response = await fetch(`${baseUrl}${path}`, init)
  const body = await response.json()
  return { response, body }
}

test('hotel health and search stay available without hotel env variables', async () => {
  const health = await request('/health')
  assert.equal(health.response.status, 200)
  assert.equal(health.body.service, 'hotel')

  const search = await request('/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      checkIn: '2027-01-10',
      checkOut: '2027-01-13',
      adults: 2,
      children: 0,
      roomQuantity: 1,
      seniorCitizen: false,
      pwd: false,
    }),
  })
  assert.equal(search.response.status, 200)
  assert.ok(search.body.results.length > 0)
})

test('hotel hold, payment, secure access and cancellation use one lifecycle', async () => {
  const held = await request('/holds', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      roomTypeId: 'deluxe',
      criteria: {
        checkIn: '2027-02-10',
        checkOut: '2027-02-13',
        adults: 2,
        children: 0,
        roomQuantity: 1,
        seniorCitizen: false,
        pwd: false,
      },
    }),
  })
  assert.equal(held.response.status, 201)

  const denied = await request(`/bookings/${held.body.booking.reference}`, {
    headers: { 'x-hotel-management-token': 'wrong-token' },
  })
  assert.equal(denied.response.status, 404)

  const paid = await request(`/bookings/${held.body.booking.reference}/payment`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-hotel-management-token': held.body.managementToken,
    },
    body: JSON.stringify({
      outcome: 'success',
      guest: { name: 'Demo Guest', email: 'demo@example.test', phone: '+63 900 000 0000', notes: '' },
    }),
  })
  assert.equal(paid.response.status, 200)
  assert.equal(paid.body.booking.status, 'confirmed')

  const cancelled = await request(`/bookings/${held.body.booking.reference}/cancel`, {
    method: 'POST',
    headers: { 'x-hotel-management-token': held.body.managementToken },
  })
  assert.equal(cancelled.response.status, 200)
  assert.equal(cancelled.body.booking.status, 'cancelled')
})

test('memory inventory prevents a second hold when the suite is exhausted', async () => {
  const holdSuite = async () => request('/holds', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      roomTypeId: 'suite',
      criteria: {
        checkIn: '2027-03-10',
        checkOut: '2027-03-13',
        adults: 2,
        children: 0,
        roomQuantity: 2,
        seniorCitizen: false,
        pwd: false,
      },
    }),
  })
  const first = await holdSuite()
  assert.equal(first.response.status, 201)
  const second = await holdSuite()
  assert.equal(second.response.status, 409)
})

test('duplicate callbacks and late payments are handled without duplicate confirmation or late stock confirmation', async () => {
  const held = await request('/holds', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      roomTypeId: 'deluxe',
      criteria: {
        checkIn: '2027-04-10',
        checkOut: '2027-04-13',
        adults: 2,
        children: 0,
        roomQuantity: 1,
        seniorCitizen: false,
        pwd: false,
      },
    }),
  })
  const reference = held.body.booking.reference
  const token = held.body.managementToken

  await request(`/bookings/${reference}/payment`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-hotel-management-token': token },
    body: JSON.stringify({
      outcome: 'success',
      guest: { name: 'Demo Guest', email: 'demo@example.test', phone: '+63 900', notes: '' },
    }),
  })
  const duplicate = await request(`/bookings/${reference}/payment`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-hotel-management-token': token },
    body: JSON.stringify({
      outcome: 'duplicate',
      guest: { name: 'Demo Guest', email: 'demo@example.test', phone: '+63 900', notes: '' },
    }),
  })
  assert.equal(duplicate.response.status, 200)
  assert.equal(duplicate.body.booking.status, 'confirmed')

  const late = await request(`/bookings/${reference}/payment`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-hotel-management-token': token },
    body: JSON.stringify({
      outcome: 'late',
      guest: { name: 'Demo Guest', email: 'demo@example.test', phone: '+63 900', notes: '' },
    }),
  })
  assert.equal(late.response.status, 422)
  assert.match(late.body.error, /exception queue/)
})

test('mock refunds record full and partial refund amounts and reject over-refunds', async () => {
  const payment = await paymentProvider.createPayment({
    bookingReference: 'RH100099',
    amountCentavos: 5000,
    currency: 'PHP',
  })
  const refund = await paymentProvider.refundPayment({
    paymentId: payment.id,
    amountCentavos: 1000,
    authorisedBy: 'demo.finance',
    reason: 'others',
  })
  assert.equal(refund.status, 'succeeded')
  assert.equal(refund.amountCentavos, 1000)

  await assert.rejects(
    paymentProvider.refundPayment({
      paymentId: payment.id,
      amountCentavos: 6000,
      authorisedBy: 'demo.finance',
      reason: 'others',
    }),
    (error) => error.status === 400,
  )

  await assert.rejects(
    paymentProvider.refundPayment({
      paymentId: 'missing',
      amountCentavos: 100,
      authorisedBy: 'demo.finance',
      reason: 'others',
    }),
    (error) => error.status === 404,
  )
})
