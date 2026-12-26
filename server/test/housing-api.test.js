const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const express = require('express')
const http = require('node:http')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server')
const { after, before, test } = require('node:test')
const HousingAuditLog = require('../models/HousingAdmin/HousingAuditLog')
const HousingInvite = require('../models/HousingAdmin/HousingInvite')
const HousingJobRequest = require('../models/HousingAdmin/HousingJobRequest')
const HousingListing = require('../models/HousingAdmin/HousingListing')
const HousingSession = require('../models/HousingAdmin/HousingSession')
const HousingSubscription = require('../models/HousingAdmin/HousingSubscription')
const HousingUser = require('../models/HousingAdmin/HousingUser')
const { createHousingRouter } = require('../routes/housing')
const { hashPassword, verifyPassword } = require('../services/housing/passwords')

const adminId = '11111111-1111-4111-8111-111111111111'
const providerId = '22222222-2222-4222-8222-222222222222'
const listingId = '33333333-3333-4333-8333-333333333333'
const pendingListingId = '44444444-4444-4444-8444-444444444444'
const subscriptionId = '55555555-5555-4555-8555-555555555555'
const secondAdminId = '66666666-6666-4666-8666-666666666666'
const adminPassword = 'correct-housing-admin-password'
const secondAdminPassword = 'second-housing-admin-password'
let mongoServer
let server
let baseUrl

before(async () => {
  mongoServer = await MongoMemoryServer.create()
  await mongoose.connect(mongoServer.getUri())
  await HousingUser.create([
    {
      _id: adminId,
      name: 'Housing Admin',
      email: 'admin@example.test',
      passwordHash: await hashPassword(adminPassword),
      role: 'admin',
      status: 'active',
    },
    {
      _id: secondAdminId,
      name: 'Second Admin',
      email: 'second-admin@example.test',
      passwordHash: await hashPassword(secondAdminPassword),
      role: 'admin',
      status: 'active',
    },
    {
      _id: providerId,
      name: 'Alex Hart',
      email: 'provider@example.test',
      role: 'provider',
      status: 'active',
    },
  ])
  await HousingListing.create([
    {
      _id: listingId,
      providerId,
      title: 'Seasonal lawn care',
      category: 'landscaping',
      description: 'Weekly mowing and edging.',
      serviceArea: 'West District',
      status: 'approved',
    },
    {
      _id: pendingListingId,
      providerId,
      title: 'Pending snow removal',
      category: 'snow removal',
      description: 'Awaiting moderation.',
      serviceArea: 'West District',
      status: 'pending',
    },
  ])
  await HousingSubscription.create({
    _id: subscriptionId,
    providerId,
    plan: 'Pro Monthly',
    status: 'trialing',
  })

  const app = express()
  app.use(express.json())
  app.use('/api/housing', createHousingRouter())
  server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/api/housing`
})

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  await mongoose.disconnect()
  if (mongoServer) await mongoServer.stop()
})

async function request(path, init = {}) {
  const response = await fetch(`${baseUrl}${path}`, init)
  const text = await response.text()
  return { response, body: text ? JSON.parse(text) : null }
}

test('Mongo-backed Housing flow authenticates admins, serves public requests, provisions invites, and revokes sessions', async () => {
  const publicListings = await request('/marketplace/listings')
  assert.equal(publicListings.response.status, 200)
  assert.equal(publicListings.body.length, 1)
  assert.equal(publicListings.body[0].id, listingId)
  assert.equal(publicListings.body[0].providerName, 'Alex Hart')

  const invalidRequest = await request('/marketplace/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      listingId,
      name: 'Chris Homeowner',
      email: 'chris@example.test',
      serviceAddress: ' ',
      description: 'Please mow this week.',
    }),
  })
  assert.equal(invalidRequest.response.status, 400)
  assert.equal(await HousingJobRequest.countDocuments(), 0)

  const createdRequest = await request('/marketplace/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      listingId,
      name: 'Chris Homeowner',
      email: 'CHRIS@example.test',
      serviceAddress: 'West District',
      description: 'Please mow this week.',
    }),
  })
  assert.equal(createdRequest.response.status, 201)
  assert.equal(createdRequest.body.requesterEmail, 'chris@example.test')
  assert.equal(createdRequest.body.homeownerId, null)
  assert.equal(await HousingJobRequest.countDocuments({ requesterEmail: 'chris@example.test' }), 1)

  const invalidLogin = await request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.test', password: 'incorrect-password' }),
  })
  assert.equal(invalidLogin.response.status, 401)

  const login = await request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ' ADMIN@example.test ', password: adminPassword }),
  })
  assert.equal(login.response.status, 200)
  assert.equal(login.body.identity.id, adminId)
  assert.match(login.body.token, /^[A-Za-z0-9_-]{43}$/)
  const tokenHash = crypto.createHash('sha256').update(login.body.token).digest('hex')
  assert.equal(await HousingSession.countDocuments({ tokenHash, revokedAt: null }), 1)
  assert.equal(await HousingSession.countDocuments({ tokenHash: login.body.token }), 0)

  const unauthorized = await request('/users')
  assert.equal(unauthorized.response.status, 401)
  const users = await request('/users', {
    headers: { Authorization: `Bearer ${login.body.token}` },
  })
  assert.equal(users.response.status, 200)
  assert.equal(users.body.length, 3)

  const selfDemotion = await request(`/users/${adminId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${login.body.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role: 'homeowner' }),
  })
  assert.equal(selfDemotion.response.status, 409)

  const waiverUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  const invite = await request('/invites', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${login.body.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: 'invited-provider@example.test',
      access: { subscription: 'waived', waivedUntil: waiverUntil },
    }),
  })
  assert.equal(invite.response.status, 201)
  assert.equal(invite.body.invite.access.subscription, 'waived')
  const storedInvite = await HousingInvite.findById(invite.body.invite.id).lean()
  assert.equal(storedInvite.tokenHash, crypto.createHash('sha256').update(invite.body.token).digest('hex'))
  assert.notEqual(storedInvite.tokenHash, invite.body.token)

  const accepted = await request('/invites/accept', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: invite.body.token,
      name: 'Invited Provider',
      password: 'long-provider-password',
    }),
  })
  assert.equal(accepted.response.status, 201)
  assert.equal(accepted.body.email, 'invited-provider@example.test')
  const newProvider = await HousingUser.findOne({ email: accepted.body.email }).select('+passwordHash').lean()
  assert.equal(newProvider.status, 'active')
  assert.equal(await verifyPassword('long-provider-password', newProvider.passwordHash), true)
  const waivedSubscription = await HousingSubscription.findOne({ providerId: newProvider._id }).lean()
  assert.equal(waivedSubscription.status, 'waived')
  assert.equal(new Date(waivedSubscription.waivedUntil).toISOString(), waiverUntil)
  const subscriptionAudit = await HousingAuditLog.findOne({
    action: 'subscription.created',
    entityType: 'subscription',
    entityId: waivedSubscription._id,
  }).lean()
  assert.ok(subscriptionAudit)

  const replay = await request('/invites/accept', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: invite.body.token,
      name: 'Invited Provider',
      password: 'long-provider-password',
    }),
  })
  assert.equal(replay.response.status, 410)

  const secondLogin = await request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'second-admin@example.test', password: secondAdminPassword }),
  })
  assert.equal(secondLogin.response.status, 200)

  const suspended = await request(`/users/${adminId}/status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${secondLogin.body.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status: 'suspended', reason: 'Temporary security test' }),
  })
  assert.equal(suspended.response.status, 200)
  const revokedBySuspension = await request('/users', {
    headers: { Authorization: `Bearer ${login.body.token}` },
  })
  assert.equal(revokedBySuspension.response.status, 401)

  const reactivated = await request(`/users/${adminId}/status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${secondLogin.body.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status: 'active' }),
  })
  assert.equal(reactivated.response.status, 200)
  const oldSessionAfterReactivation = await request('/users', {
    headers: { Authorization: `Bearer ${login.body.token}` },
  })
  assert.equal(oldSessionAfterReactivation.response.status, 401)

  const logout = await request('/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${secondLogin.body.token}` },
  })
  assert.equal(logout.response.status, 204)
  const revokedSessionUse = await request('/users', {
    headers: { Authorization: `Bearer ${secondLogin.body.token}` },
  })
  assert.equal(revokedSessionUse.response.status, 401)
})
