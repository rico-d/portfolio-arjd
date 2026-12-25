import type {
  ActiveSubscriptionStatus,
  ContentDecision,
  CreateInviteInput,
  CreatedInvite,
  HousingSnapshot,
  HousingMarketplaceListing,
  HousingJobRequest,
  PublicHousingRequestInput,
  InviteAccess,
  JobRequestUpdate,
  ListingUpdate,
  UserUpdate,
} from '../types'

export interface HousingAdminService {
  signIn(email?: string, password?: string): Promise<HousingAdminIdentity>
  signOut(): Promise<void>
  getSnapshot(): Promise<HousingSnapshot>
  getPublicListings(): Promise<HousingMarketplaceListing[]>
  createPublicRequest(input: PublicHousingRequestInput): Promise<HousingJobRequest>
  updateUser(id: string, changes: UserUpdate): Promise<HousingSnapshot>
  activateUser(id: string): Promise<HousingSnapshot>
  suspendUser(id: string, reason: string): Promise<HousingSnapshot>
  removeUser(id: string, reason: string): Promise<HousingSnapshot>
  updateListing(id: string, changes: ListingUpdate): Promise<HousingSnapshot>
  moderateListing(id: string, decision: ContentDecision, reason?: string): Promise<HousingSnapshot>
  updateJobRequest(id: string, changes: JobRequestUpdate): Promise<HousingSnapshot>
  moderateJobRequest(id: string, decision: ContentDecision, reason?: string): Promise<HousingSnapshot>
  setSubscriptionStatus(id: string, status: ActiveSubscriptionStatus): Promise<HousingSnapshot>
  waiveSubscription(id: string, waivedUntil?: string | null): Promise<HousingSnapshot>
  createInvite(input: CreateInviteInput): Promise<CreatedInvite>
  revokeInvite(id: string): Promise<HousingSnapshot>
  acceptInvite(token: string, name: string, password?: string): Promise<HousingSnapshot | null>
}

export interface HousingAdminIdentity {
  id: string
  name: string
  email: string
}

export type { InviteAccess }
