import { describe, expect, it } from 'vitest'
import { DEMO_ADMIN_ID, createHousingSeed, createMockAdminService } from './mockAdminService'

const start = new Date('2026-01-01T00:00:00.000Z')

function service() {
  let time = start
  let tokenIndex = 0
  const adminService = createMockAdminService({
    now: () => new Date(time),
    createToken: () => `test-token-${++tokenIndex}`,
  })
  return {
    adminService,
    advanceDays(days: number) {
      time = new Date(time.getTime() + days * 24 * 60 * 60 * 1000)
    },
  }
}

describe('housing admin mock service', () => {
  it('seeds fictional users, listings, job requests, subscriptions, and audit history', async () => {
    const snapshot = await createMockAdminService({ now: () => start }).getSnapshot()
    expect(snapshot.users).toHaveLength(12)
    expect(snapshot.listings).toHaveLength(10)
    expect(snapshot.jobRequests).toHaveLength(10)
    expect(snapshot.subscriptions.length).toBeGreaterThan(0)
    expect(snapshot.auditLog.length).toBeGreaterThan(0)
  })

  it('shows all approved provider listings and accepts homeowner requests without an account', async () => {
    const { adminService } = service()
    const listings = await adminService.getPublicListings()
    expect(listings.length).toBeGreaterThan(4)
    expect(listings.every((listing) => listing.status === 'approved')).toBe(true)
    expect(listings.some((listing) => listing.title === 'Seasonal lawn care' && listing.providerName === 'Alex Hart')).toBe(true)

    const request = await adminService.createPublicRequest({
      listingId: listings[0].id,
      name: 'Chris Homeowner',
      email: 'CHRIS@example.test',
      serviceAddress: 'West District',
      description: 'Please mow the front lawn this week.',
    })
    expect(request).toMatchObject({
      homeownerId: null,
      requesterName: 'Chris Homeowner',
      requesterEmail: 'chris@example.test',
      providerId: listings[0].providerId,
      status: 'pending',
    })
    const snapshot = await adminService.getSnapshot()
    expect(snapshot.jobRequests[0].id).toBe(request.id)
    expect(snapshot.auditLog[0]).toMatchObject({
      action: 'jobRequest.created',
      actorId: 'public',
      entityId: request.id,
    })
  })

  it('requires reasons, protects the signed-in admin, and audits user changes', async () => {
    const { adminService } = service()
    await expect(adminService.suspendUser(DEMO_ADMIN_ID, 'self')).rejects.toThrow('cannot suspend your own')
    await expect(adminService.removeUser('user-home-avery', '  ')).rejects.toThrow('A reason is required')

    const result = await adminService.removeUser('user-home-avery', 'Duplicate account')
    expect(result.users.find((user) => user.id === 'user-home-avery')?.status).toBe('removed')
    expect(result.auditLog[0]).toMatchObject({
      action: 'user.removed',
      entityId: 'user-home-avery',
      reason: 'Duplicate account',
    })
  })

  it('reactivates a suspended user and prevents reactivation of removed users', async () => {
    const { adminService } = service()
    const result = await adminService.activateUser('user-home-taylor')
    expect(result.users.find((user) => user.id === 'user-home-taylor')?.status).toBe('active')
    expect(result.auditLog[0].action).toBe('user.activated')
    await expect(adminService.activateUser('user-provider-blair')).rejects.toThrow('cannot be reactivated')
  })

  it('requires rejection reasons and records moderation decisions in the audit log', async () => {
    const { adminService } = service()
    await expect(adminService.moderateListing('listing-01', 'reject')).rejects.toThrow('A reason is required')

    const result = await adminService.moderateListing('listing-01', 'reject', 'Misleading service area')
    expect(result.listings.find((listing) => listing.id === 'listing-01')?.status).toBe('rejected')
    expect(result.auditLog[0]).toMatchObject({
      action: 'listing.rejected',
      reason: 'Misleading service area',
    })
  })

  it('records who granted a subscription waiver and its optional end date', async () => {
    const { adminService } = service()
    const until = '2026-01-12T00:00:00.000Z'
    const result = await adminService.waiveSubscription('subscription-sam', until)
    expect(result.subscriptions.find((item) => item.id === 'subscription-sam')).toMatchObject({
      status: 'waived',
      waivedBy: DEMO_ADMIN_ID,
      waivedUntil: until,
    })
    expect(result.auditLog[0].action).toBe('subscription.waived')
  })

  it('creates seven-day invites by default and accepts an invite only once', async () => {
    const { adminService } = service()
    const { invite, token } = await adminService.createInvite({
      email: '  invited.provider@example.test ',
      access: { subscription: 'waived', waivedUntil: '2026-01-20T00:00:00.000Z' },
    })
    expect(invite.email).toBe('invited.provider@example.test')
    expect(invite.expiresAt).toBe('2026-01-08T00:00:00.000Z')
    expect(invite).not.toHaveProperty('token')

    const result = await adminService.acceptInvite(token, 'New Provider')
    if (!result) throw new Error('The mock service should return its updated state.')
    const createdUser = result.users.find((user) => user.email === invite.email)
    expect(createdUser).toMatchObject({ name: 'New Provider', role: 'provider', status: 'active' })
    expect(result.subscriptions.find((item) => item.providerId === createdUser?.id)).toMatchObject({
      status: 'waived',
      waivedBy: DEMO_ADMIN_ID,
      waivedUntil: '2026-01-20T00:00:00.000Z',
    })
    expect(result.invites.find((item) => item.id === invite.id)?.status).toBe('accepted')
    await expect(adminService.acceptInvite(token, 'New Provider')).rejects.toThrow('invalid or has already been used')
  })

  it('rejects invalid invite details and expires unused invitations', async () => {
    const { adminService, advanceDays } = service()
    await expect(adminService.createInvite({ email: 'not-an-email' })).rejects.toThrow('valid email')
    await expect(adminService.createInvite({ email: 'provider@example.test', expiresInDays: 0 })).rejects.toThrow('1 to 30 days')

    const { token, invite } = await adminService.createInvite({ email: 'provider@example.test' })
    advanceDays(8)
    expect((await adminService.getSnapshot()).invites.find((item) => item.id === invite.id)?.status).toBe('expired')
    await expect(adminService.acceptInvite(token, 'Provider')).rejects.toThrow('Invite has expired')
  })

  it('returns cloned data so callers cannot mutate the in-memory store', async () => {
    const { adminService } = service()
    const firstSnapshot = await adminService.getSnapshot()
    firstSnapshot.users[0].name = 'Changed outside the service'

    const secondSnapshot = await adminService.getSnapshot()
    expect(secondSnapshot.users[0].name).not.toBe('Changed outside the service')
  })

  it('keeps seed generation independent between instances', () => {
    const first = createHousingSeed(start)
    const second = createHousingSeed(start)
    first.users[0].name = 'Changed'
    expect(second.users[0].name).toBe('Robin Admin')
  })
})
