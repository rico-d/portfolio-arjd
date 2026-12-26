export type UserRole = 'homeowner' | 'provider' | 'admin'
export type UserStatus = 'active' | 'suspended' | 'removed'
export type ContentStatus = 'pending' | 'approved' | 'rejected' | 'removed'
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'waived'
export type InviteStatus = 'pending' | 'accepted' | 'revoked' | 'expired'
export type ServiceCategory = 'snow removal' | 'landscaping'

export interface HousingUser {
  id: string
  name: string
  email: string
  role: UserRole
  status: UserStatus
  createdAt: string
}

export interface HousingListing {
  id: string
  providerId: string
  title: string
  category: ServiceCategory
  description: string
  serviceArea: string
  status: ContentStatus
  createdAt: string
}

export interface HousingMarketplaceListing extends HousingListing {
  providerName: string
}

export interface HousingJobRequest {
  id: string
  homeownerId: string | null
  requesterName: string
  requesterEmail: string
  providerId: string | null
  title: string
  category: ServiceCategory
  description: string
  serviceAddress: string
  status: ContentStatus
  createdAt: string
}

export interface HousingSubscription {
  id: string
  providerId: string
  plan: string
  status: SubscriptionStatus
  currentPeriodEndsAt: string | null
  waivedBy: string | null
  waivedUntil: string | null
}

export interface InviteAccess {
  subscription: 'standard' | 'waived'
  waivedUntil: string | null
}

export interface HousingInvite {
  id: string
  email: string
  access: InviteAccess
  expiresAt: string
  status: InviteStatus
  createdAt: string
  acceptedAt: string | null
  revokedAt: string | null
}

export interface HousingAuditEntry {
  id: string
  actorId: string | null
  action: string
  entityType: 'user' | 'listing' | 'jobRequest' | 'subscription' | 'invite'
  entityId: string
  details: string
  reason: string | null
  createdAt: string
}

export interface HousingSnapshot {
  users: HousingUser[]
  listings: HousingListing[]
  jobRequests: HousingJobRequest[]
  subscriptions: HousingSubscription[]
  invites: HousingInvite[]
  auditLog: HousingAuditEntry[]
}

export type UserUpdate = Partial<Pick<HousingUser, 'name' | 'email' | 'role'>>
export type ListingUpdate = Partial<Pick<HousingListing, 'title' | 'category' | 'description' | 'serviceArea'>>
export type JobRequestUpdate = Partial<Pick<HousingJobRequest, 'title' | 'category' | 'description' | 'serviceAddress' | 'providerId'>>
export type ContentDecision = 'approve' | 'reject' | 'remove'
export type ActiveSubscriptionStatus = Exclude<SubscriptionStatus, 'waived'>

export interface CreateInviteInput {
  email: string
  access?: Partial<InviteAccess>
  expiresInDays?: number
}

export interface PublicHousingRequestInput {
  listingId: string
  name: string
  email: string
  serviceAddress: string
  description: string
}

export interface CreatedInvite {
  invite: HousingInvite
  token: string
}
