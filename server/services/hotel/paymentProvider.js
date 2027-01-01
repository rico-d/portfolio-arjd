const crypto = require('node:crypto')

class MockPaymentProvider {
  constructor() {
    this.payments = new Map()
  }

  async createPayment({ bookingReference, amountCentavos, currency = 'PHP' }) {
    const id = `pay_demo_${crypto.randomBytes(8).toString('hex')}`
    this.payments.set(id, {
      id,
      amountCentavos,
      currency,
      status: 'pending',
      bookingReference,
    })
    return this.payments.get(id)
  }

  async retrievePayment(paymentId) {
    return this.payments.get(paymentId) || null
  }

  async confirmPayment(paymentId, status = 'succeeded') {
    const payment = this.payments.get(paymentId)
    if (!payment) return null
    payment.status = status
    return payment
  }

  async refundPayment({ paymentId, amountCentavos, authorisedBy, reason }) {
    const payment = this.payments.get(paymentId)
    if (!payment) throw Object.assign(new Error('Payment was not found.'), { status: 404 })
    if (amountCentavos > payment.amountCentavos) throw Object.assign(new Error('Refund exceeds the payment amount.'), { status: 400 })
    return {
      id: `ref_demo_${crypto.randomBytes(8).toString('hex')}`,
      paymentId,
      amountCentavos,
      status: 'succeeded',
      authorisedBy,
      reason,
    }
  }
}

class PayMongoPaymentProvider {
  constructor({ secretKey, apiBaseUrl = 'https://api.paymongo.com/v1' }) {
    if (!secretKey) throw Object.assign(new Error('PAYMONGO_SECRET_KEY is required.'), { status: 503 })
    this.secretKey = secretKey
    this.apiBaseUrl = apiBaseUrl.replace(/\/$/, '')
  }

  headers() {
    return {
      accept: 'application/json',
      'content-type': 'application/json',
      authorization: `Basic ${Buffer.from(`${this.secretKey}:`).toString('base64')}`,
    }
  }

  async retrievePayment(paymentId) {
    const response = await fetch(`${this.apiBaseUrl}/payments/${encodeURIComponent(paymentId)}`, {
      headers: this.headers(),
    })
    if (!response.ok) throw Object.assign(new Error('PayMongo could not retrieve the payment.'), { status: 502 })
    const body = await response.json()
    const attributes = body.data?.attributes
    return {
      id: body.data?.id,
      amountCentavos: attributes?.amount,
      currency: attributes?.currency || 'PHP',
      status: attributes?.status,
    }
  }

  async refundPayment({ paymentId, amountCentavos, authorisedBy, reason }) {
    const response = await fetch(`${this.apiBaseUrl}/refunds`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        data: {
          attributes: {
            amount: amountCentavos,
            payment_id: paymentId,
            reason: reason === 'duplicate' ? 'duplicate' : reason === 'fraudulent' ? 'fraudulent' : 'others',
            notes: `Authorised by ${authorisedBy}`,
          },
        },
      }),
    })
    const body = await response.json().catch(() => null)
    if (!response.ok) throw Object.assign(new Error(body?.errors?.[0]?.detail || 'PayMongo refund failed.'), { status: 502 })
    const attributes = body.data?.attributes
    return {
      id: body.data?.id,
      paymentId,
      amountCentavos: attributes?.amount,
      status: attributes?.status,
      authorisedBy,
      reason,
    }
  }
}

module.exports = { MockPaymentProvider, PayMongoPaymentProvider }
