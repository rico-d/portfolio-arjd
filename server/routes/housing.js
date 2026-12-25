const crypto = require('node:crypto')
const express = require('express')
const { rateLimit } = require('express-rate-limit')
const { createRequireAdmin } = require('../middleware/requireAdmin')
const {
  httpError,
  requireObject,
  requireUuid,
  validateAdminLogin,
  validateContentUpdate,
  validateInvite,
  validateInviteAcceptance,
  validateModeration,
  validatePublicHousingRequest,
  validateSubscription,
  validateUserStatus,
  validateUserUpdate,
} = require('../services/housing/validation')
const { HousingRepository } = require('../repositories/housingRepository')
const { verifyPassword } = require('../services/housing/passwords')

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function createHousingRouter({ repository = new HousingRepository() } = {}) {
  const router = express.Router()
  const requireAdmin = createRequireAdmin(repository)
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ error: 'Too many sign-in attempts. Try again later.' }),
  })

  router.post('/auth/login', loginLimiter, asyncRoute(async (req, res) => {
    const input = validateAdminLogin(req.body)
    const user = await repository.getUserForLogin(input.email)
    const passwordMatches = await verifyPassword(input.password, user?.passwordHash)
    if (!user || !passwordMatches || user.role !== 'admin' || user.status !== 'active') {
      throw httpError(401, 'Email or password is incorrect.')
    }

    res.json({
      token: await repository.createSession(user.id),
      identity: { id: user.id, name: user.name, email: user.email },
    })
  }))

  router.post('/invites/accept', asyncRoute(async (req, res) => {
    const { token, name, password } = validateInviteAcceptance(req.body)
    const tokenHash = hashToken(token)
    const invite = await repository.getInviteByTokenHash(tokenHash)
    if (!invite || invite.status !== 'pending' || new Date(invite.expiresAt) <= new Date()) {
      throw httpError(410, 'This invitation is invalid, expired, or has already been used.')
    }

    let provider
    try {
      provider = await repository.acceptInvite(tokenHash, name, password)
    } catch (error) {
      if (error.status) throw error
      if (error.code === 11000) throw httpError(409, 'An account already exists for this invitation.')
      throw error
    }

    res.status(201).json({ accepted: true, email: provider.email })
  }))

  router.get('/marketplace/listings', asyncRoute(async (_req, res) => {
    res.json(await repository.listPublicListings())
  }))

  router.post('/marketplace/requests', asyncRoute(async (req, res) => {
    const input = validatePublicHousingRequest(req.body)
    const listing = await repository.getPublicListing(input.listingId)
    if (!listing) throw httpError(404, 'This service listing is no longer available.')
    const request = await repository.createPublicJobRequest({
      listing,
      name: input.name,
      email: input.email,
      serviceAddress: input.serviceAddress,
      description: input.description,
    })
    res.status(201).json(request)
  }))

  router.use(requireAdmin)

  router.post('/auth/logout', asyncRoute(async (req, res) => {
    await repository.revokeSession(req.housingSessionTokenHash, req.housingAdmin.id)
    res.status(204).end()
  }))

  router.get('/users', asyncRoute(async (_req, res) => {
    res.json(await repository.listUsers())
  }))

  router.patch('/users/:id', asyncRoute(async (req, res) => {
    const id = requireUuid(req.params.id, 'User ID')
    const changes = validateUserUpdate(req.body)
    if (id === req.housingAdmin.id && changes.role && changes.role !== 'admin') {
      throw httpError(409, 'You cannot remove your own admin role.')
    }
    const existingUser = await repository.getUser(id)
    if (!existingUser) throw httpError(404, 'User not found.')
    if (existingUser.status === 'removed') throw httpError(409, 'Removed accounts cannot be edited.')

    let user
    try {
      user = await repository.updateUser(id, changes, req.housingAdmin.id)
    } catch (error) {
      if (error.code === 11000) throw httpError(409, 'An account already exists for that email address.')
      throw error
    }
    if (!user) throw httpError(404, 'User not found.')
    res.json(user)
  }))

  router.patch('/users/:id/status', asyncRoute(async (req, res) => {
    const id = requireUuid(req.params.id, 'User ID')
    const { status, reason } = validateUserStatus(req.body)
    if (id === req.housingAdmin.id && status !== 'active') {
      throw httpError(409, 'You cannot suspend or remove your own admin account.')
    }
    const existingUser = await repository.getUser(id)
    if (!existingUser) throw httpError(404, 'User not found.')
    if (existingUser.status === 'removed' && status !== 'removed') {
      throw httpError(409, 'Removed accounts cannot be reactivated.')
    }
    if (existingUser.status === status) throw httpError(409, `Account is already ${status}.`)

    const user = await repository.updateUserStatus(id, status, reason, req.housingAdmin.id)
    if (!user) throw httpError(404, 'User not found.')
    res.json(user)
  }))

  router.get('/moderation', asyncRoute(async (_req, res) => {
    res.json(await repository.listModeration())
  }))

  router.patch('/moderation/listings/:id', asyncRoute(async (req, res) => {
    const id = requireUuid(req.params.id, 'Listing ID')
    const changes = validateContentUpdate(req.body, 'listing')
    const existing = await repository.getContent('listing', id)
    if (!existing) throw httpError(404, 'Listing not found.')
    if (existing.status === 'removed') throw httpError(409, 'Removed listings cannot be edited.')
    const listing = await repository.updateListing(id, changes, req.housingAdmin.id)
    if (!listing) throw httpError(404, 'Listing not found.')
    res.json(listing)
  }))

  router.patch('/moderation/job-requests/:id', asyncRoute(async (req, res) => {
    const id = requireUuid(req.params.id, 'Job request ID')
    const changes = validateContentUpdate(req.body, 'jobRequest')
    if (changes.providerId) {
      const provider = await repository.getUser(changes.providerId)
      if (!provider || provider.role !== 'provider' || provider.status !== 'active') {
        throw httpError(400, 'Choose an active provider account.')
      }
    }
    const existing = await repository.getContent('jobRequest', id)
    if (!existing) throw httpError(404, 'Job request not found.')
    if (existing.status === 'removed') throw httpError(409, 'Removed job requests cannot be edited.')
    const jobRequest = await repository.updateJobRequest(id, changes, req.housingAdmin.id)
    if (!jobRequest) throw httpError(404, 'Job request not found.')
    res.json(jobRequest)
  }))

  const moderate = (kind) => asyncRoute(async (req, res) => {
    const id = requireUuid(req.params.id, kind === 'listing' ? 'Listing ID' : 'Job request ID')
    const { status, reason } = validateModeration(req.body)
    const existing = await repository.getContent(kind, id)
    if (!existing) throw httpError(404, kind === 'listing' ? 'Listing not found.' : 'Job request not found.')
    if (existing.status === 'removed') throw httpError(409, 'Removed content cannot be moderated.')
    const result = await repository.moderateContent(kind, id, status, reason, req.housingAdmin.id)
    if (!result) throw httpError(409, 'Removed content cannot be moderated.')
    res.json({ id, status })
  })

  router.patch('/moderation/listings/:id/status', moderate('listing'))
  router.patch('/moderation/job-requests/:id/status', moderate('jobRequest'))

  router.get('/subscriptions', asyncRoute(async (_req, res) => {
    res.json(await repository.listSubscriptions())
  }))

  router.patch('/subscriptions/:id', asyncRoute(async (req, res) => {
    const id = requireUuid(req.params.id, 'Subscription ID')
    const changes = validateSubscription(req.body)
    const subscription = await repository.updateSubscription(id, changes.status, changes.waivedUntil, req.housingAdmin.id)
    if (!subscription) throw httpError(404, 'Subscription not found.')
    res.json(subscription)
  }))

  router.get('/invites', asyncRoute(async (_req, res) => {
    res.json(await repository.listInvites())
  }))

  router.post('/invites', asyncRoute(async (req, res) => {
    const input = validateInvite(req.body)
    if (await repository.hasUserEmail(input.email)) {
      throw httpError(409, 'An account already exists for this email address.')
    }
    await repository.expirePendingInvites(req.housingAdmin.id)
    if (await repository.hasActiveInvite(input.email)) {
      throw httpError(409, 'An active invitation already exists for this email.')
    }

    const token = crypto.randomBytes(32).toString('base64url')
    let invite
    try {
      invite = await repository.createInvite({
        email: input.email,
        tokenHash: hashToken(token),
        access: input.access,
        waivedUntil: input.waivedUntil,
        expiresAt: new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000).toISOString(),
        actorId: req.housingAdmin.id,
      })
    } catch (error) {
      if (error.code === 11000) {
        throw httpError(409, 'An active invitation already exists for this email.')
      }
      throw error
    }
    res.status(201).json({ invite, token })
  }))

  router.patch('/invites/:id', asyncRoute(async (req, res) => {
    const id = requireUuid(req.params.id, 'Invite ID')
    const body = requireObject(req.body)
    if (Object.keys(body).length !== 1 || body.status !== 'revoked') {
      throw httpError(400, 'Only a pending invitation can be revoked.')
    }
    const invite = await repository.revokeInvite(id, req.housingAdmin.id)
    if (!invite) throw httpError(409, 'Only active pending invitations can be revoked.')
    res.json({ id, status: 'revoked' })
  }))

  router.get('/audit', asyncRoute(async (_req, res) => {
    res.json(await repository.listAudit())
  }))

  router.use((error, _req, res, _next) => {
    const status = Number.isInteger(error.status) ? error.status : 500
    if (status >= 500) console.error('Housing API operation failed:', error.cause || error.message)
    res.status(status).json({
      error: status >= 500 ? 'The Housing service could not complete the request.' : error.message,
    })
  })

  return router
}

module.exports = { createHousingRouter, hashToken }
