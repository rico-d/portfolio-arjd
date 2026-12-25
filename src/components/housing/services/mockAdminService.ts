import type {
  ActiveSubscriptionStatus,
  ContentDecision,
  CreateInviteInput,
  CreatedInvite,
  HousingAuditEntry,
  HousingInvite,
  HousingJobRequest,
  HousingListing,
  HousingMarketplaceListing,
  HousingSnapshot,
  HousingSubscription,
  HousingUser,
  InviteAccess,
  JobRequestUpdate,
  ListingUpdate,
  PublicHousingRequestInput,
  ServiceCategory,
  UserUpdate,
} from '../types'
import type { HousingAdminService } from './adminService'

export const DEMO_ADMIN_ID = 'user-admin-robin'

function daysFrom(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000).toISOString()
}

export function createHousingSeed(now = new Date()): HousingSnapshot {
  const users: HousingUser[] = [
    { id: DEMO_ADMIN_ID, name: 'Robin Admin', email: 'robin.admin@example.test', role: 'admin', status: 'active', createdAt: daysFrom(now, -420) },
    { id: 'user-admin-casey', name: 'Casey Admin', email: 'casey.admin@example.test', role: 'admin', status: 'active', createdAt: daysFrom(now, -390) },
    { id: 'user-home-avery', name: 'Avery Brooks', email: 'avery.brooks@example.test', role: 'homeowner', status: 'active', createdAt: daysFrom(now, -50) },
    { id: 'user-home-jamie', name: 'Jamie Carter', email: 'jamie.carter@example.test', role: 'homeowner', status: 'active', createdAt: daysFrom(now, -35) },
    { id: 'user-home-morgan', name: 'Morgan Davis', email: 'morgan.davis@example.test', role: 'homeowner', status: 'active', createdAt: daysFrom(now, -26) },
    { id: 'user-home-taylor', name: 'Taylor Ellis', email: 'taylor.ellis@example.test', role: 'homeowner', status: 'suspended', createdAt: daysFrom(now, -21) },
    { id: 'user-home-jordan', name: 'Jordan Flores', email: 'jordan.flores@example.test', role: 'homeowner', status: 'active', createdAt: daysFrom(now, -12) },
    { id: 'user-provider-sam', name: 'Sam Green', email: 'sam.green@example.test', role: 'provider', status: 'active', createdAt: daysFrom(now, -110) },
    { id: 'user-provider-alex', name: 'Alex Hart', email: 'alex.hart@example.test', role: 'provider', status: 'active', createdAt: daysFrom(now, -92) },
    { id: 'user-provider-riley', name: 'Riley Jones', email: 'riley.jones@example.test', role: 'provider', status: 'active', createdAt: daysFrom(now, -73) },
    { id: 'user-provider-drew', name: 'Drew Kim', email: 'drew.kim@example.test', role: 'provider', status: 'active', createdAt: daysFrom(now, -44) },
    { id: 'user-provider-blair', name: 'Blair Lee', email: 'blair.lee@example.test', role: 'provider', status: 'removed', createdAt: daysFrom(now, -30) },
  ]

  const listingSeeds: Array<[string, string, string, ServiceCategory, string, string, HousingListing['status']]> = [
    ['listing-01', 'user-provider-sam', 'Driveway snow clearing', 'snow removal', 'Clear snow from residential driveways and walkways.', 'North District', 'pending'],
    ['listing-02', 'user-provider-alex', 'Seasonal lawn care', 'landscaping', 'Weekly mowing and edging for small and medium lawns.', 'West District', 'approved'],
    ['listing-03', 'user-provider-riley', 'Spring garden cleanup', 'landscaping', 'Debris removal, bed cleanup, and seasonal preparation.', 'Central District', 'approved'],
    ['listing-04', 'user-provider-drew', 'Snow plowing service', 'snow removal', 'Residential plowing after snowfall, with optional salting.', 'East District', 'pending'],
    ['listing-05', 'user-provider-sam', 'Hedge trimming', 'landscaping', 'Shape and trim established hedges.', 'North District', 'rejected'],
    ['listing-06', 'user-provider-alex', 'Sidewalk de-icing', 'snow removal', 'Sidewalk clearing and pet-safe de-icing treatments.', 'West District', 'approved'],
    ['listing-07', 'user-provider-riley', 'Mulch and planting', 'landscaping', 'Mulch installation and seasonal plantings.', 'Central District', 'approved'],
    ['listing-08', 'user-provider-drew', 'Roof snow raking', 'snow removal', 'Ground-accessible roof snow raking for detached homes.', 'East District', 'approved'],
    ['listing-09', 'user-provider-sam', 'Lawn aeration', 'landscaping', 'Core aeration and overseeding for residential lawns.', 'North District', 'removed'],
    ['listing-10', 'user-provider-alex', 'Storm cleanup', 'snow removal', 'Post-storm snow clearing for shared residential paths.', 'West District', 'approved'],
  ]
  const listings: HousingListing[] = listingSeeds.map(([id, providerId, title, category, description, serviceArea, status], index) => ({
    id, providerId, title, category, description, serviceArea, status, createdAt: daysFrom(now, -20 + index),
  }))

  const jobSeeds: Array<[string, string, string | null, string, ServiceCategory, string, string, HousingJobRequest['status']]> = [
    ['job-01', 'user-home-avery', 'user-provider-sam', 'Clear driveway after snowfall', 'snow removal', 'Two-car driveway and front walk need clearing.', 'North District', 'pending'],
    ['job-02', 'user-home-jamie', 'user-provider-alex', 'Weekly lawn mowing', 'landscaping', 'Mow and edge a small front and back lawn.', 'West District', 'approved'],
    ['job-03', 'user-home-morgan', null, 'Spring yard cleanup', 'landscaping', 'Remove branches and prepare garden beds.', 'Central District', 'pending'],
    ['job-04', 'user-home-taylor', 'user-provider-drew', 'Plow the private lane', 'snow removal', 'Clear snow from the shared driveway entrance.', 'East District', 'rejected'],
    ['job-05', 'user-home-jordan', 'user-provider-riley', 'Trim front hedges', 'landscaping', 'Trim two mature hedges along the front walk.', 'Central District', 'approved'],
    ['job-06', 'user-home-avery', null, 'Clear sidewalk and steps', 'snow removal', 'Clear front steps and public sidewalk.', 'North District', 'pending'],
    ['job-07', 'user-home-jamie', 'user-provider-sam', 'Install garden mulch', 'landscaping', 'Refresh the front planting beds with mulch.', 'West District', 'approved'],
    ['job-08', 'user-home-morgan', null, 'Remove fallen branches', 'landscaping', 'Remove fallen branches from the back lawn.', 'Central District', 'pending'],
    ['job-09', 'user-home-jordan', 'user-provider-drew', 'Roof snow raking', 'snow removal', 'Remove snow from the lower roof edge.', 'East District', 'removed'],
    ['job-10', 'user-home-taylor', null, 'Prepare lawn for winter', 'landscaping', 'Final mow and leaf cleanup before winter.', 'East District', 'pending'],
  ]
  const jobRequests: HousingJobRequest[] = jobSeeds.map(([id, homeownerId, providerId, title, category, description, serviceAddress, status], index) => {
    const homeowner = users.find((user) => user.id === homeownerId)
    if (!homeowner) throw new Error(`Missing seed homeowner ${homeownerId}.`)
    return {
      id,
      homeownerId,
      requesterName: homeowner.name,
      requesterEmail: homeowner.email,
      providerId,
      title,
      category,
      description,
      serviceAddress,
      status,
      createdAt: daysFrom(now, -12 + index),
    }
  })

  const subscriptions: HousingSubscription[] = [
    { id: 'subscription-sam', providerId: 'user-provider-sam', plan: 'Pro Monthly', status: 'active', currentPeriodEndsAt: daysFrom(now, 18), waivedBy: null, waivedUntil: null },
    { id: 'subscription-alex', providerId: 'user-provider-alex', plan: 'Pro Monthly', status: 'trialing', currentPeriodEndsAt: daysFrom(now, 9), waivedBy: null, waivedUntil: null },
    { id: 'subscription-riley', providerId: 'user-provider-riley', plan: 'Pro Annual', status: 'past_due', currentPeriodEndsAt: daysFrom(now, -2), waivedBy: null, waivedUntil: null },
    { id: 'subscription-drew', providerId: 'user-provider-drew', plan: 'Pro Monthly', status: 'waived', currentPeriodEndsAt: null, waivedBy: DEMO_ADMIN_ID, waivedUntil: daysFrom(now, 35) },
    { id: 'subscription-blair', providerId: 'user-provider-blair', plan: 'Pro Monthly', status: 'canceled', currentPeriodEndsAt: daysFrom(now, -5), waivedBy: null, waivedUntil: null },
  ]

  const invites: HousingInvite[] = [{
    id: 'invite-landscape-demo',
    email: 'new.provider@example.test',
    access: { subscription: 'waived', waivedUntil: daysFrom(now, 30) },
    expiresAt: daysFrom(now, 5),
    status: 'pending',
    createdAt: daysFrom(now, -2),
    acceptedAt: null,
    revokedAt: null,
  }]

  const auditLog: HousingAuditEntry[] = [
    { id: 'audit-seed-01', actorId: DEMO_ADMIN_ID, action: 'listing.approved', entityType: 'listing', entityId: 'listing-02', details: 'Approved seasonal lawn care listing', reason: null, createdAt: daysFrom(now, -3) },
    { id: 'audit-seed-02', actorId: DEMO_ADMIN_ID, action: 'user.suspended', entityType: 'user', entityId: 'user-home-taylor', details: 'Suspended homeowner account', reason: 'Repeated spam reports', createdAt: daysFrom(now, -4) },
    { id: 'audit-seed-03', actorId: 'user-admin-casey', action: 'subscription.waived', entityType: 'subscription', entityId: 'subscription-drew', details: 'Granted temporary subscription waiver', reason: null, createdAt: daysFrom(now, -8) },
  ]

  return { users, listings, jobRequests, subscriptions, invites, auditLog }
}

const clone = <T,>(value: T): T => structuredClone(value)

function requiredText(value: string, label: string) {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(`${label} is required.`)
  return trimmed
}

function validEmail(value: string) {
  const email = value.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.')
  return email
}

function validFutureDate(value: string | null | undefined, now: Date) {
  if (value == null || value === '') return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime()) || date <= now) throw new Error('The waiver end date must be a valid future date.')
  return date.toISOString()
}

export interface MockHousingServiceOptions {
  seed?: HousingSnapshot
  now?: () => Date
  createToken?: () => string
}

export function createMockAdminService(options: MockHousingServiceOptions = {}): HousingAdminService {
  const now = options.now ?? (() => new Date())
  const createToken = options.createToken ?? (() => globalThis.crypto.randomUUID())
  const state = clone(options.seed ?? createHousingSeed(now()))
  const inviteTokens = new Map<string, string>()
  let nextId = 1

  const findUser = (id: string) => {
    const user = state.users.find((entry) => entry.id === id)
    if (!user) throw new Error('User not found.')
    return user
  }
  const findListing = (id: string) => {
    const listing = state.listings.find((entry) => entry.id === id)
    if (!listing) throw new Error('Listing not found.')
    return listing
  }
  const findJob = (id: string) => {
    const job = state.jobRequests.find((entry) => entry.id === id)
    if (!job) throw new Error('Job request not found.')
    return job
  }
  const findSubscription = (id: string) => {
    const subscription = state.subscriptions.find((entry) => entry.id === id)
    if (!subscription) throw new Error('Subscription not found.')
    return subscription
  }
  const audit = (action: string, entityType: HousingAuditEntry['entityType'], entityId: string, details: string, reason: string | null = null, actorId = DEMO_ADMIN_ID) => {
    state.auditLog.unshift({
      id: `audit-${nextId++}`,
      actorId,
      action,
      entityType,
      entityId,
      details,
      reason,
      createdAt: now().toISOString(),
    })
  }
  const snapshot = async () => {
    const current = clone(state)
    const currentTime = now().getTime()
    current.invites = current.invites.map((invite) => (
      invite.status === 'pending' && new Date(invite.expiresAt).getTime() <= currentTime
        ? { ...invite, status: 'expired' }
        : invite
    ))
    return current
  }
  const setContentStatus = (decision: ContentDecision) => {
    if (decision === 'approve') return 'approved'
    if (decision === 'reject') return 'rejected'
    return 'removed'
  }
  const validateDecision = (decision: ContentDecision, reason?: string) => {
    if (decision === 'reject' || decision === 'remove') return requiredText(reason ?? '', 'A reason')
    return null
  }
  const moderateContent = (id: string, decision: ContentDecision, reason: string | undefined, entity: 'listing' | 'jobRequest') => {
    const normalizedReason = validateDecision(decision, reason)
    const record = entity === 'listing' ? findListing(id) : findJob(id)
    if (record.status === 'removed') throw new Error('Removed content cannot be moderated.')
    record.status = setContentStatus(decision)
    const label = entity === 'jobRequest' ? 'job request' : entity
    const action = decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'removed'
    const pastDecision = decision === 'approve' ? 'Approved' : decision === 'reject' ? 'Rejected' : 'Removed'
    audit(`${entity}.${action}`, entity, id, `${pastDecision} ${label}`, normalizedReason)
  }
  const validateInviteAccess = (access: Partial<InviteAccess> | undefined, currentTime: Date): InviteAccess => {
    const subscription = access?.subscription ?? 'standard'
    if (subscription !== 'standard' && subscription !== 'waived') throw new Error('Unsupported invite subscription access.')
    return {
      subscription,
      waivedUntil: subscription === 'waived' ? validFutureDate(access?.waivedUntil, currentTime) : null,
    }
  }

  return {
    async signIn() {
      return { id: DEMO_ADMIN_ID, name: 'Robin Admin', email: 'robin.admin@example.test' }
    },
    async signOut() {
      return undefined
    },
    getSnapshot: snapshot,
    async getPublicListings(): Promise<HousingMarketplaceListing[]> {
      return clone(state.listings
        .filter((listing) => listing.status === 'approved')
        .flatMap((listing) => {
          const provider = state.users.find((user) => user.id === listing.providerId)
          return provider?.role === 'provider' && provider.status === 'active'
            ? [{ ...listing, providerName: provider.name }]
            : []
        }))
    },
    async createPublicRequest(input: PublicHousingRequestInput): Promise<HousingJobRequest> {
      const listing = state.listings.find((entry) => entry.id === input.listingId && entry.status === 'approved')
      if (!listing) throw new Error('This service listing is no longer available.')
      const provider = findUser(listing.providerId)
      if (provider.role !== 'provider' || provider.status !== 'active') {
        throw new Error('This service listing is no longer available.')
      }
      const request: HousingJobRequest = {
        id: `public-job-${nextId++}`,
        homeownerId: null,
        requesterName: requiredText(input.name, 'Name'),
        requesterEmail: validEmail(input.email),
        providerId: listing.providerId,
        title: listing.title,
        category: listing.category,
        description: requiredText(input.description, 'Request details'),
        serviceAddress: requiredText(input.serviceAddress, 'Service address'),
        status: 'pending',
        createdAt: now().toISOString(),
      }
      state.jobRequests.unshift(request)
      audit('jobRequest.created', 'jobRequest', request.id, 'Public visitor submitted a service request', null, 'public')
      return clone(request)
    },
    async updateUser(id: string, changes: UserUpdate) {
      const user = findUser(id)
      if (user.status === 'removed') throw new Error('Removed accounts cannot be edited.')
      const updated: UserUpdate = { ...changes }
      if (changes.name !== undefined) updated.name = requiredText(changes.name, 'Name')
      if (changes.email !== undefined) updated.email = validEmail(changes.email)
      if (updated.email && state.users.some((entry) => entry.id !== id && entry.email.toLowerCase() === updated.email)) {
        throw new Error('Another account already uses this email address.')
      }
      if (Object.keys(updated).length === 0) throw new Error('Provide at least one user change.')
      Object.assign(user, updated)
      audit('user.updated', 'user', id, 'Updated account details')
      return snapshot()
    },
    async activateUser(id) {
      const user = findUser(id)
      if (user.status === 'removed') throw new Error('Removed accounts cannot be reactivated.')
      if (user.status === 'active') throw new Error('Account is already active.')
      user.status = 'active'
      audit('user.activated', 'user', id, 'Reactivated account')
      return snapshot()
    },
    async suspendUser(id, reason) {
      const normalizedReason = requiredText(reason, 'A reason')
      const user = findUser(id)
      if (id === DEMO_ADMIN_ID) throw new Error('You cannot suspend your own admin account.')
      if (user.status === 'removed') throw new Error('Removed accounts cannot be suspended.')
      user.status = 'suspended'
      audit('user.suspended', 'user', id, 'Suspended account', normalizedReason)
      return snapshot()
    },
    async removeUser(id, reason) {
      const normalizedReason = requiredText(reason, 'A reason')
      const user = findUser(id)
      if (id === DEMO_ADMIN_ID) throw new Error('You cannot remove your own admin account.')
      if (user.status === 'removed') throw new Error('Account is already removed.')
      user.status = 'removed'
      audit('user.removed', 'user', id, 'Soft-removed account', normalizedReason)
      return snapshot()
    },
    async updateListing(id, changes: ListingUpdate) {
      const listing = findListing(id)
      if (listing.status === 'removed') throw new Error('Removed listings cannot be edited.')
      const updated: ListingUpdate = { ...changes }
      if (changes.title !== undefined) updated.title = requiredText(changes.title, 'Title')
      if (changes.description !== undefined) updated.description = requiredText(changes.description, 'Description')
      if (changes.serviceArea !== undefined) updated.serviceArea = requiredText(changes.serviceArea, 'Service area')
      if (!Object.keys(updated).length) throw new Error('Provide at least one listing change.')
      Object.assign(listing, updated)
      audit('listing.updated', 'listing', id, 'Updated listing details')
      return snapshot()
    },
    async moderateListing(id, decision, reason) {
      moderateContent(id, decision, reason, 'listing')
      return snapshot()
    },
    async updateJobRequest(id, changes: JobRequestUpdate) {
      const job = findJob(id)
      if (job.status === 'removed') throw new Error('Removed job requests cannot be edited.')
      const updated: JobRequestUpdate = { ...changes }
      if (changes.title !== undefined) updated.title = requiredText(changes.title, 'Title')
      if (changes.description !== undefined) updated.description = requiredText(changes.description, 'Description')
      if (changes.serviceAddress !== undefined) updated.serviceAddress = requiredText(changes.serviceAddress, 'Service address')
      if (changes.providerId !== undefined && changes.providerId !== null) {
        const provider = findUser(changes.providerId)
        if (provider.role !== 'provider' || provider.status !== 'active') throw new Error('Select an active provider account.')
      }
      if (!Object.keys(updated).length) throw new Error('Provide at least one job request change.')
      Object.assign(job, updated)
      audit('jobRequest.updated', 'jobRequest', id, 'Updated job request details')
      return snapshot()
    },
    async moderateJobRequest(id, decision, reason) {
      moderateContent(id, decision, reason, 'jobRequest')
      return snapshot()
    },
    async setSubscriptionStatus(id, status: ActiveSubscriptionStatus) {
      const subscription = findSubscription(id)
      subscription.status = status
      subscription.waivedBy = null
      subscription.waivedUntil = null
      audit('subscription.status_changed', 'subscription', id, `Set subscription status to ${status}`)
      return snapshot()
    },
    async waiveSubscription(id, waivedUntil) {
      const subscription = findSubscription(id)
      const endDate = validFutureDate(waivedUntil, now())
      subscription.status = 'waived'
      subscription.waivedBy = DEMO_ADMIN_ID
      subscription.waivedUntil = endDate
      audit('subscription.waived', 'subscription', id, 'Granted subscription waiver')
      return snapshot()
    },
    async createInvite(input: CreateInviteInput): Promise<CreatedInvite> {
      const email = validEmail(input.email)
      if (state.invites.some((invite) => invite.email.toLowerCase() === email && invite.status === 'pending' && new Date(invite.expiresAt) > now())) {
        throw new Error('An active invitation already exists for this email.')
      }
      const days = input.expiresInDays ?? 7
      if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error('Invite expiry must be from 1 to 30 days.')
      const access = validateInviteAccess(input.access, now())
      const token = requiredText(createToken(), 'Invite token')
      const invite: HousingInvite = {
        id: `invite-${nextId++}`,
        email,
        access,
        expiresAt: daysFrom(now(), days),
        status: 'pending',
        createdAt: now().toISOString(),
        acceptedAt: null,
        revokedAt: null,
      }
      state.invites.unshift(invite)
      inviteTokens.set(invite.id, token)
      audit('invite.created', 'invite', invite.id, `Invited ${email}`)
      return { invite: clone(invite), token }
    },
    async revokeInvite(id) {
      const invite = state.invites.find((entry) => entry.id === id)
      if (!invite) throw new Error('Invite not found.')
      if (invite.status !== 'pending' || new Date(invite.expiresAt) <= now()) throw new Error('Only active pending invites can be revoked.')
      invite.status = 'revoked'
      invite.revokedAt = now().toISOString()
      audit('invite.revoked', 'invite', id, `Revoked invitation for ${invite.email}`)
      return snapshot()
    },
    async acceptInvite(token, name) {
      const inviteToken = requiredText(token, 'Invite token')
      const inviteName = requiredText(name, 'Name')
      const invite = state.invites.find((entry) => inviteTokens.get(entry.id) === inviteToken)
      if (!invite || invite.status !== 'pending') throw new Error('Invite is invalid or has already been used.')
      if (new Date(invite.expiresAt) <= now()) {
        invite.status = 'expired'
        throw new Error('Invite has expired.')
      }
      if (state.users.some((user) => user.email.toLowerCase() === invite.email)) throw new Error('An account already exists for this invitation.')
      const createdAt = now().toISOString()
      const userId = `user-${nextId++}`
      state.users.unshift({ id: userId, name: inviteName, email: invite.email, role: 'provider', status: 'active', createdAt })
      state.subscriptions.unshift({
        id: `subscription-${nextId++}`,
        providerId: userId,
        plan: 'Pro Monthly',
        status: invite.access.subscription === 'waived' ? 'waived' : 'trialing',
        currentPeriodEndsAt: invite.access.waivedUntil,
        waivedBy: invite.access.subscription === 'waived' ? DEMO_ADMIN_ID : null,
        waivedUntil: invite.access.subscription === 'waived' ? invite.access.waivedUntil : null,
      })
      invite.status = 'accepted'
      invite.acceptedAt = createdAt
      audit('invite.accepted', 'invite', invite.id, `Invitation accepted by ${invite.email}`, null, 'system')
      return snapshot()
    },
  }
}
