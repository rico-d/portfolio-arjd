const { createHash, randomBytes, randomUUID } = require('node:crypto')
const HousingAuditLog = require('../models/HousingAdmin/HousingAuditLog')
const HousingInvite = require('../models/HousingAdmin/HousingInvite')
const HousingJobRequest = require('../models/HousingAdmin/HousingJobRequest')
const HousingListing = require('../models/HousingAdmin/HousingListing')
const HousingSession = require('../models/HousingAdmin/HousingSession')
const HousingSubscription = require('../models/HousingAdmin/HousingSubscription')
const HousingUser = require('../models/HousingAdmin/HousingUser')
const { hashPassword } = require('../services/housing/passwords')
const { httpError } = require('../services/housing/validation')

function plain(record) {
  return record && typeof record.toObject === 'function' ? record.toObject() : record
}

function iso(value) {
  return value ? new Date(value).toISOString() : null
}

function mapUser(record) {
  const row = plain(record)
  return row ? {
    id: String(row._id),
    name: row.name,
    email: row.email,
    role: row.role,
    status: row.status,
    createdAt: iso(row.createdAt),
  } : null
}

function mapListing(record) {
  const row = plain(record)
  return {
    id: String(row._id),
    providerId: row.providerId,
    title: row.title,
    category: row.category,
    description: row.description,
    serviceArea: row.serviceArea,
    status: row.status,
    createdAt: iso(row.createdAt),
  }
}

function mapJobRequest(record) {
  const row = plain(record)
  return {
    id: String(row._id),
    homeownerId: row.homeownerId,
    requesterName: row.requesterName,
    requesterEmail: row.requesterEmail,
    providerId: row.providerId,
    title: row.title,
    category: row.category,
    description: row.description,
    serviceAddress: row.serviceAddress,
    status: row.status,
    createdAt: iso(row.createdAt),
  }
}

function mapSubscription(record) {
  const row = plain(record)
  return {
    id: String(row._id),
    providerId: row.providerId,
    plan: row.plan,
    status: row.status,
    currentPeriodEndsAt: iso(row.currentPeriodEndsAt),
    waivedBy: row.waivedBy,
    waivedUntil: iso(row.waivedUntil),
  }
}

function mapInvite(record) {
  const row = plain(record)
  return {
    id: String(row._id),
    email: row.email,
    access: {
      subscription: row.accessSubscription,
      waivedUntil: iso(row.waivedUntil),
    },
    expiresAt: iso(row.expiresAt),
    status: row.status === 'pending' && new Date(row.expiresAt) <= new Date() ? 'expired' : row.status,
    createdAt: iso(row.createdAt),
    acceptedAt: iso(row.acceptedAt),
    revokedAt: iso(row.revokedAt),
  }
}

function mapAudit(record) {
  const row = plain(record)
  return {
    id: String(row._id),
    actorId: row.actorId,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    details: row.details,
    reason: row.reason,
    createdAt: iso(row.createdAt),
  }
}

class HousingRepository {
  async createSession(userId) {
    const token = randomBytes(32).toString('base64url')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    await HousingSession.create({
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
    })
    return token
  }

  async getSessionByTokenHash(tokenHash) {
    const session = await HousingSession.findOne({
      tokenHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).lean()
    return session ? { id: session._id, userId: session.userId } : null
  }

  async revokeSession(tokenHash, userId) {
    const session = await HousingSession.findOneAndUpdate({
      tokenHash,
      userId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }, {
      $set: { revokedAt: new Date() },
    }, { returnDocument: 'after' }).lean()
    return Boolean(session)
  }

  async revokeUserSessions(userId) {
    await HousingSession.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    )
  }

  async writeAudit({ actorId = null, action, entityType, entityId, details, reason = null }) {
    const record = await HousingAuditLog.create({
      actorId,
      action,
      entityType,
      entityId: String(entityId),
      details,
      reason,
    })
    return mapAudit(record)
  }

  async getUser(id) {
    return mapUser(await HousingUser.findById(id).lean())
  }

  async getUserForLogin(email) {
    const user = await HousingUser.findOne({ email }).select('+passwordHash').lean()
    return user ? { ...mapUser(user), passwordHash: user.passwordHash } : null
  }

  async listUsers() {
    const rows = await HousingUser.find().sort({ createdAt: -1 }).lean()
    return rows.map(mapUser)
  }

  async hasUserEmail(email) {
    return Boolean(await HousingUser.exists({ email }))
  }

  async updateUser(id, changes, actorId) {
    const row = await HousingUser.findByIdAndUpdate(id, {
      $set: { ...changes, updatedBy: actorId, lastActionReason: null },
    }, { returnDocument: 'after', runValidators: true }).lean()
    if (!row) return null
    if (changes.role) await this.revokeUserSessions(id)
    await this.writeAudit({
      actorId,
      action: 'user.updated',
      entityType: 'user',
      entityId: id,
      details: 'Updated account details',
    })
    return mapUser(row)
  }

  async updateUserStatus(id, status, reason, actorId) {
    const row = await HousingUser.findByIdAndUpdate(id, {
      $set: { status, lastActionReason: reason, updatedBy: actorId },
    }, { returnDocument: 'after', runValidators: true }).lean()
    if (!row) return null
    if (status !== 'active') await this.revokeUserSessions(id)
    const action = status === 'active' ? 'activated' : status
    await this.writeAudit({
      actorId,
      action: `user.${action}`,
      entityType: 'user',
      entityId: id,
      details: `${status === 'active' ? 'Reactivated' : status === 'removed' ? 'Soft-removed' : 'Suspended'} account`,
      reason,
    })
    return mapUser(row)
  }

  async listModeration() {
    const [listings, jobs] = await Promise.all([
      HousingListing.find().sort({ createdAt: -1 }).lean(),
      HousingJobRequest.find().sort({ createdAt: -1 }).lean(),
    ])
    return { listings: listings.map(mapListing), jobRequests: jobs.map(mapJobRequest) }
  }

  async listPublicListings() {
    const rows = await HousingListing.find({ status: 'approved' }).sort({ createdAt: -1 }).lean()
    if (!rows.length) return []
    const providerIds = [...new Set(rows.map((listing) => listing.providerId))]
    const providers = await HousingUser.find({
      _id: { $in: providerIds },
      role: 'provider',
      status: 'active',
    }).select('_id name').lean()
    const providerNames = new Map(providers.map((provider) => [provider._id, provider.name]))
    return rows
      .filter((listing) => providerNames.has(listing.providerId))
      .map((listing) => ({ ...mapListing(listing), providerName: providerNames.get(listing.providerId) }))
  }

  async getPublicListing(id) {
    const row = await HousingListing.findOne({ _id: id, status: 'approved' }).lean()
    if (!row) return null
    const provider = await HousingUser.findOne({
      _id: row.providerId,
      role: 'provider',
      status: 'active',
    }).select('_id name').lean()
    return provider ? { ...mapListing(row), providerName: provider.name } : null
  }

  async createPublicJobRequest({ listing, name, email, serviceAddress, description }) {
    const record = await HousingJobRequest.create({
      homeownerId: null,
      requesterName: name,
      requesterEmail: email,
      providerId: listing.providerId,
      title: listing.title,
      category: listing.category,
      description,
      serviceAddress,
      status: 'pending',
    })
    await this.writeAudit({
      action: 'jobRequest.created',
      entityType: 'jobRequest',
      entityId: record._id,
      details: 'Public visitor submitted a service request',
    })
    return mapJobRequest(record)
  }

  async getContent(kind, id) {
    const Model = kind === 'listing' ? HousingListing : HousingJobRequest
    const row = await Model.findById(id).lean()
    return row ? (kind === 'listing' ? mapListing(row) : mapJobRequest(row)) : null
  }

  async updateListing(id, changes, actorId) {
    const row = await HousingListing.findByIdAndUpdate(id, {
      $set: { ...changes, updatedBy: actorId, lastActionReason: null },
    }, { returnDocument: 'after', runValidators: true }).lean()
    if (!row) return null
    await this.writeAudit({
      actorId,
      action: 'listing.updated',
      entityType: 'listing',
      entityId: id,
      details: 'Updated listing details',
    })
    return mapListing(row)
  }

  async updateJobRequest(id, changes, actorId) {
    const row = await HousingJobRequest.findByIdAndUpdate(id, {
      $set: { ...changes, updatedBy: actorId, lastActionReason: null },
    }, { returnDocument: 'after', runValidators: true }).lean()
    if (!row) return null
    await this.writeAudit({
      actorId,
      action: 'jobRequest.updated',
      entityType: 'jobRequest',
      entityId: id,
      details: 'Updated job request details',
    })
    return mapJobRequest(row)
  }

  async moderateContent(kind, id, status, reason, actorId) {
    const Model = kind === 'listing' ? HousingListing : HousingJobRequest
    const entityType = kind === 'listing' ? 'listing' : 'jobRequest'
    const row = await Model.findOneAndUpdate({ _id: id, status: { $ne: 'removed' } }, {
      $set: { status, lastActionReason: reason, updatedBy: actorId },
    }, { returnDocument: 'after', runValidators: true }).lean()
    if (!row) return null
    const action = status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'removed'
    await this.writeAudit({
      actorId,
      action: `${entityType}.${action}`,
      entityType,
      entityId: id,
      details: `${action[0].toUpperCase()}${action.slice(1)} ${kind === 'listing' ? 'listing' : 'job request'}`,
      reason,
    })
    return row
  }

  async listSubscriptions() {
    const rows = await HousingSubscription.find().sort({ createdAt: -1 }).lean()
    return rows.map(mapSubscription)
  }

  async updateSubscription(id, status, waivedUntil, actorId) {
    const row = await HousingSubscription.findByIdAndUpdate(id, {
      $set: {
        status,
        waivedBy: status === 'waived' ? actorId : null,
        waivedUntil: status === 'waived' ? waivedUntil : null,
        lastActionReason: null,
        updatedBy: actorId,
      },
    }, { returnDocument: 'after', runValidators: true }).lean()
    if (!row) return null
    await this.writeAudit({
      actorId,
      action: status === 'waived' ? 'subscription.waived' : 'subscription.status_changed',
      entityType: 'subscription',
      entityId: id,
      details: status === 'waived' ? 'Granted subscription waiver' : `Set subscription status to ${status}`,
    })
    return mapSubscription(row)
  }

  async listInvites() {
    const rows = await HousingInvite.find().sort({ createdAt: -1 }).lean()
    return rows.map(mapInvite)
  }

  async expirePendingInvites(actorId) {
    const expired = await HousingInvite.find({
      status: 'pending',
      expiresAt: { $lte: new Date() },
    }).select('_id').lean()
    for (const invite of expired) {
      const updated = await HousingInvite.findOneAndUpdate({
        _id: invite._id,
        status: 'pending',
        expiresAt: { $lte: new Date() },
      }, {
        $set: { status: 'expired', updatedBy: actorId, lastActionReason: null },
      }, { returnDocument: 'after' }).lean()
      if (updated) {
        await this.writeAudit({
          actorId,
          action: 'invite.expired',
          entityType: 'invite',
          entityId: invite._id,
          details: `Expired invitation for ${updated.email}`,
        })
      }
    }
  }

  async hasActiveInvite(email) {
    return Boolean(await HousingInvite.exists({
      email,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    }))
  }

  async createInvite(input) {
    const row = await HousingInvite.create({
      email: input.email,
      tokenHash: input.tokenHash,
      accessSubscription: input.access,
      waivedUntil: input.waivedUntil,
      expiresAt: input.expiresAt,
      status: 'pending',
      createdBy: input.actorId,
      updatedBy: input.actorId,
    })
    await this.writeAudit({
      actorId: input.actorId,
      action: 'invite.created',
      entityType: 'invite',
      entityId: row._id,
      details: `Invited ${input.email}`,
    })
    return mapInvite(row)
  }

  async getInviteByTokenHash(tokenHash) {
    const row = await HousingInvite.findOne({ tokenHash }).lean()
    if (!row) return null
    return {
      id: row._id,
      email: row.email,
      access: {
        subscription: row.accessSubscription,
        waivedUntil: iso(row.waivedUntil),
      },
      status: row.status,
      expiresAt: iso(row.expiresAt),
      createdBy: row.createdBy,
    }
  }

  async acceptInvite(tokenHash, name, password) {
    const now = new Date()
    const invite = await HousingInvite.findOne({ tokenHash, status: 'pending', expiresAt: { $gt: now } }).lean()
    if (!invite) throw httpError(410, 'This invitation is invalid, expired, or has already been used.')
    const userId = randomUUID()
    let userCreated = false
    let subscriptionCreated = false
    let inviteClaimed = false

    try {
      await HousingUser.create({
        _id: userId,
        name,
        email: invite.email,
        passwordHash: await hashPassword(password),
        role: 'provider',
        status: 'suspended',
      })
      userCreated = true

      const standardPeriodEndsAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)
      const subscription = await HousingSubscription.create({
        providerId: userId,
        plan: 'Pro Monthly',
        status: invite.accessSubscription === 'waived' ? 'waived' : 'trialing',
        currentPeriodEndsAt: invite.accessSubscription === 'waived' ? null : standardPeriodEndsAt,
        waivedBy: invite.accessSubscription === 'waived' ? invite.createdBy : null,
        waivedUntil: invite.accessSubscription === 'waived' ? invite.waivedUntil : null,
      })
      subscriptionCreated = true

      const claimedInvite = await HousingInvite.findOneAndUpdate({
        _id: invite._id,
        status: 'pending',
        expiresAt: { $gt: new Date() },
      }, {
        $set: {
          status: 'accepted',
          acceptedBy: userId,
          acceptedAt: new Date(),
          updatedBy: 'system',
        },
      }, { returnDocument: 'after' }).lean()
      if (!claimedInvite) throw httpError(410, 'This invitation is invalid, expired, or has already been used.')
      inviteClaimed = true

      const activeUser = await HousingUser.findByIdAndUpdate(userId, {
        $set: { status: 'active', updatedBy: 'system' },
      }, { returnDocument: 'after', runValidators: true }).lean()
      if (!activeUser) throw new Error('The provider account could not be activated.')

      await this.writeAudit({
        actorId: 'system',
        action: 'user.created',
        entityType: 'user',
        entityId: userId,
        details: 'Created provider account from invitation',
      })
      await this.writeAudit({
        actorId: 'system',
        action: 'subscription.created',
        entityType: 'subscription',
        entityId: subscription._id,
        details: `Created ${invite.accessSubscription === 'waived' ? 'waived' : 'trial'} provider subscription`,
      })
      await this.writeAudit({
        actorId: 'system',
        action: 'invite.accepted',
        entityType: 'invite',
        entityId: invite._id,
        details: `Invitation accepted by ${invite.email}`,
      })
      return mapUser(activeUser)
    } catch (error) {
      if (subscriptionCreated) await HousingSubscription.deleteOne({ providerId: userId })
      if (userCreated) await HousingUser.deleteOne({ _id: userId })
      if (inviteClaimed) {
        await HousingInvite.findOneAndUpdate({ _id: invite._id, status: 'accepted', acceptedBy: userId }, {
          $set: { status: 'pending', acceptedBy: null, acceptedAt: null, updatedBy: invite.createdBy },
        })
      }
      if (error.status) throw error
      if (error.code === 11000) throw httpError(409, 'An account already exists for this invitation.')
      throw error
    }
  }

  async revokeInvite(id, actorId) {
    const row = await HousingInvite.findOneAndUpdate({
      _id: id,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    }, {
      $set: {
        status: 'revoked',
        revokedAt: new Date(),
        updatedBy: actorId,
        lastActionReason: null,
      },
    }, { returnDocument: 'after' }).lean()
    if (!row) return null
    await this.writeAudit({
      actorId,
      action: 'invite.revoked',
      entityType: 'invite',
      entityId: id,
      details: `Revoked invitation for ${row.email}`,
    })
    return mapInvite(row)
  }

  async listAudit() {
    const rows = await HousingAuditLog.find().sort({ createdAt: -1 }).limit(1000).lean()
    return rows.map(mapAudit)
  }
}

module.exports = { HousingRepository }
