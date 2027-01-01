const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const express = require('express')
const http = require('node:http')
const { after, before, test } = require('node:test')
const { createPayMongoWebhookRouter, verifyPayMongoSignature } = require('../routes/hotelPayments')
const { MockPaymentProvider } = require('../services/hotel/paymentProvider')

let server
let baseUrl
const secret = 'hotel_webhook_test_secret'
const clock = () => new Date('2027-01-01T00:00:00Z')

before(async () => {
  const app = express()
  app.use(
    '/api/hotel/webhooks/paymongo',
    express.raw({ type: 'application/json' }),
    createPayMongoWebhookRouter({
      webhookSecret: secret,
      paymentProvider: new MockPaymentProvider(),
      clock,
    }),
  )
  server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/api/hotel/webhooks/paymongo`
})

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
})

function signedHeader(rawBody, timestamp = Math.floor(clock().getTime() / 1000), mode = 'te') {
  const signature = crypto.createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')
  return `t=${timestamp},${mode}=${signature}`
}

test('PayMongo signature uses raw body, timestamp and test-mode signature', () => {
  const raw = Buffer.from(JSON.stringify({ data: { id: 'evt_test', attributes: { type: 'payment.paid' } } }))
  const timestamp = Math.floor(clock().getTime() / 1000)
  assert.equal(verifyPayMongoSignature({
    rawBody: raw,
    header: signedHeader(raw.toString('utf8'), timestamp),
    webhookSecret: secret,
    clock,
  }), true)

  assert.throws(() => verifyPayMongoSignature({
    rawBody: raw,
    header: signedHeader(raw.toString('utf8'), timestamp - 600),
    webhookSecret: secret,
    clock,
  }), (error) => error.status === 400)

  assert.throws(() => verifyPayMongoSignature({
    rawBody: Buffer.from('tampered'),
    header: signedHeader(raw.toString('utf8'), timestamp),
    webhookSecret: secret,
    clock,
  }), (error) => error.status === 401)
})

test('PayMongo webhook rejects bad signatures and accepts duplicate event IDs once only', async () => {
  const payload = JSON.stringify({
    data: { id: 'evt_duplicate', attributes: { type: 'payment.paid', data: { id: 'pay_demo_test' } } },
  })
  const bad = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'paymongo-signature': 't=0,te=bad' },
    body: payload,
  })
  assert.equal(bad.status, 400)

  const timestamp = Math.floor(clock().getTime() / 1000)
  const validHeader = signedHeader(payload, timestamp)
  const first = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'paymongo-signature': validHeader },
    body: payload,
  })
  assert.equal(first.status, 200)
  assert.equal((await first.json()).duplicate, false)

  const second = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'paymongo-signature': validHeader },
    body: payload,
  })
  assert.equal(second.status, 200)
  assert.equal((await second.json()).duplicate, true)
})
