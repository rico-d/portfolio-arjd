const crypto = require('node:crypto')
const express = require('express')

function parseSignatureHeader(header) {
  const values = {}
  for (const part of String(header || '').split(',')) {
    const separator = part.indexOf('=')
    if (separator > -1) values[part.slice(0, separator).trim()] = part.slice(separator + 1).trim()
  }
  return values
}

function safeEqualHex(left, right) {
  const leftBuffer = Buffer.from(left, 'hex')
  const rightBuffer = Buffer.from(right, 'hex')
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer)
}

function verifyPayMongoSignature({ rawBody, header, webhookSecret, clock = () => new Date() }) {
  const parts = parseSignatureHeader(header)
  const timestamp = Number(parts.t)
  if (!timestamp || (!parts.te && !parts.li)) throw Object.assign(new Error('Invalid PayMongo signature header.'), { status: 400 })
  const ageSeconds = Math.abs(clock().getTime() / 1000 - timestamp)
  if (ageSeconds > 300) throw Object.assign(new Error('PayMongo webhook timestamp is too old.'), { status: 400 })
  const expected = crypto.createHmac('sha256', webhookSecret)
    .update(`${timestamp}.${rawBody.toString('utf8')}`)
    .digest('hex')
  const matchesTest = parts.te ? safeEqualHex(expected, parts.te) : false
  const matchesLive = parts.li ? safeEqualHex(expected, parts.li) : false
  if (!matchesTest && !matchesLive) {
    throw Object.assign(new Error('PayMongo webhook signature is invalid.'), { status: 401 })
  }
  return true
}

function createPayMongoWebhookRouter({
  webhookSecret,
  paymentProvider,
  clock = () => new Date(),
} = {}) {
  const router = express.Router()
  const seenEvents = new Set()

  router.post('/', (req, res, next) => {
    if (!webhookSecret) return next(Object.assign(new Error('PayMongo webhook is not configured.'), { status: 503 }))
    try {
      verifyPayMongoSignature({
        rawBody: Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || ''),
        header: req.get('paymongo-signature'),
        webhookSecret,
        clock,
      })
      const payload = JSON.parse(req.body.toString('utf8'))
      const event = payload.data
      const eventId = event?.id
      if (!eventId) throw Object.assign(new Error('PayMongo event ID is missing.'), { status: 400 })
      if (seenEvents.has(eventId)) return res.status(200).json({ received: true, duplicate: true })
      seenEvents.add(eventId)

      const paymentId = event?.attributes?.data?.id
        || event?.attributes?.data?.attributes?.payment_id
        || event?.attributes?.payment_id
      if (paymentId && paymentProvider?.retrievePayment) {
        Promise.resolve(paymentProvider.retrievePayment(paymentId))
          .catch((error) => next(error))
      }
      res.status(200).json({ received: true, duplicate: false })
    } catch (error) {
      next(error)
    }
  })

  router.use((error, _req, res, _next) => {
    const status = Number.isInteger(error.status) ? error.status : 500
    res.status(status).json({ error: status >= 500 ? 'Webhook could not be processed.' : error.message })
  })

  return router
}

module.exports = {
  createPayMongoWebhookRouter,
  verifyPayMongoSignature,
  parseSignatureHeader,
}
