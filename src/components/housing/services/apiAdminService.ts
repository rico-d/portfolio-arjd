import type {
  ActiveSubscriptionStatus,
  ContentDecision,
  CreateInviteInput,
  CreatedInvite,
  HousingSnapshot,
  JobRequestUpdate,
  ListingUpdate,
  HousingMarketplaceListing,
  HousingJobRequest,
  PublicHousingRequestInput,
  UserUpdate,
} from '../types'
import type { HousingAdminIdentity, HousingAdminService } from './adminService'

interface ApiModerationResponse {
  listings: HousingSnapshot['listings']
  jobRequests: HousingSnapshot['jobRequests']
}

interface ApiInviteResponse {
  invite: CreatedInvite['invite']
  token: string
}

interface ApiErrorResponse {
  error?: string
}

interface ApiLoginResponse {
  token: string
  identity: HousingAdminIdentity
}

interface ApiServiceOptions {
  apiBaseUrl?: string
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
}

export function createApiAdminService(options: ApiServiceOptions = {}): HousingAdminService {
  const apiBaseUrl = (options.apiBaseUrl ?? import.meta.env.VITE_HOUSING_API_BASE_URL ?? '').replace(/\/$/, '')
  const storage = options.storage ?? (typeof window === 'undefined' ? undefined : window.sessionStorage)
  const sessionKey = 'housing-admin-token'
  let sessionToken: string | null = null

  const storeToken = (token: string | null) => {
    sessionToken = token
    if (token) storage?.setItem(sessionKey, token)
    else storage?.removeItem(sessionKey)
  }

  const request = async <T,>(
    path: string,
    init: RequestInit = {},
    requireSession = true,
  ): Promise<T> => {
    const headers = new Headers(init.headers)
    headers.set('Accept', 'application/json')
    if (init.body) headers.set('Content-Type', 'application/json')
    if (requireSession) {
      const token = sessionToken ?? storage?.getItem(sessionKey)
      if (!token) throw new Error('Sign in with an admin account to continue.')
      headers.set('Authorization', `Bearer ${token}`)
    }

    let response: Response
    try {
      response = await fetch(`${apiBaseUrl}/api/housing${path}`, { ...init, headers })
    } catch {
      throw new Error('The Housing API could not be reached. Check the server and try again.')
    }

    const text = await response.text()
    let payload: T | ApiErrorResponse
    try {
      payload = text ? JSON.parse(text) as T | ApiErrorResponse : {} as T
    } catch {
      throw new Error(`The Housing API returned an invalid response (HTTP ${response.status}).`)
    }
    if (!response.ok) {
      const apiError = payload as ApiErrorResponse
      throw new Error(apiError.error || `Housing API request failed (HTTP ${response.status}).`)
    }
    return payload as T
  }

  const getSnapshot = async (): Promise<HousingSnapshot> => {
    const [users, moderation, subscriptions, invites, auditLog] = await Promise.all([
      request<HousingSnapshot['users']>('/users'),
      request<ApiModerationResponse>('/moderation'),
      request<HousingSnapshot['subscriptions']>('/subscriptions'),
      request<HousingSnapshot['invites']>('/invites'),
      request<HousingSnapshot['auditLog']>('/audit'),
    ])
    return {
      users,
      listings: moderation.listings,
      jobRequests: moderation.jobRequests,
      subscriptions,
      invites,
      auditLog,
    }
  }

  const signIn = async (email?: string, password?: string): Promise<HousingAdminIdentity> => {
    if (!email?.trim() || !password) throw new Error('Enter your admin email and password.')
    storeToken(null)
    const result = await request<ApiLoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password }),
    }, false)
    if (!result.token || !result.identity?.id) throw new Error('The Housing API returned an invalid sign-in response.')
    storeToken(result.token)
    return result.identity
  }

  return {
    signIn,
    async signOut() {
      if (!sessionToken && !storage?.getItem(sessionKey)) return
      try {
        await request('/auth/logout', { method: 'POST' })
      } finally {
        storeToken(null)
      }
    },
    getSnapshot,
    getPublicListings() {
      return request<HousingMarketplaceListing[]>('/marketplace/listings', {}, false)
    },
    createPublicRequest(input: PublicHousingRequestInput) {
      return request<HousingJobRequest>('/marketplace/requests', {
        method: 'POST',
        body: JSON.stringify(input),
      }, false)
    },
    updateUser(id: string, changes: UserUpdate) {
      return request(`/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      }).then(getSnapshot)
    },
    activateUser(id: string) {
      return request(`/users/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'active' }),
      }).then(getSnapshot)
    },
    suspendUser(id: string, reason: string) {
      return request(`/users/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'suspended', reason }),
      }).then(getSnapshot)
    },
    removeUser(id: string, reason: string) {
      return request(`/users/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'removed', reason }),
      }).then(getSnapshot)
    },
    updateListing(id: string, changes: ListingUpdate) {
      return request(`/moderation/listings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      }).then(getSnapshot)
    },
    moderateListing(id: string, decision: ContentDecision, reason?: string) {
      return request(`/moderation/listings/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, reason }),
      }).then(getSnapshot)
    },
    updateJobRequest(id: string, changes: JobRequestUpdate) {
      return request(`/moderation/job-requests/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      }).then(getSnapshot)
    },
    moderateJobRequest(id: string, decision: ContentDecision, reason?: string) {
      return request(`/moderation/job-requests/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, reason }),
      }).then(getSnapshot)
    },
    setSubscriptionStatus(id: string, status: ActiveSubscriptionStatus) {
      return request(`/subscriptions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }).then(getSnapshot)
    },
    waiveSubscription(id: string, waivedUntil?: string | null) {
      return request(`/subscriptions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'waived', waivedUntil }),
      }).then(getSnapshot)
    },
    async createInvite(input: CreateInviteInput) {
      return request<ApiInviteResponse>('/invites', {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    revokeInvite(id: string) {
      return request(`/invites/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'revoked' }),
      }).then(getSnapshot)
    },
    async acceptInvite(token: string, name: string, password?: string) {
      await request('/invites/accept', {
        method: 'POST',
        body: JSON.stringify({ token, name, password }),
      }, false)
      return null
    },
  }
}
