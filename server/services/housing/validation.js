const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ROLES = new Set(['homeowner', 'provider', 'admin'])
const USER_STATUSES = new Set(['active', 'suspended', 'removed'])
const CONTENT_DECISIONS = new Set(['approve', 'reject', 'remove'])
const CATEGORIES = new Set(['snow removal', 'landscaping'])
const SUBSCRIPTION_STATUSES = new Set(['active', 'trialing', 'past_due', 'canceled', 'waived'])
const INVITE_ACCESS = new Set(['standard', 'waived'])

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function requireObject(value, label = 'Request body') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw httpError(400, `${label} must be an object.`)
  }
  return value
}

function requireUuid(value, label = 'ID') {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) throw httpError(400, `${label} must be a valid UUID.`)
  return value
}

function requireText(value, label, maxLength = 2000) {
  if (typeof value !== 'string' || !value.trim()) throw httpError(400, `${label} is required.`)
  if (value.trim().length > maxLength) throw httpError(400, `${label} must be no longer than ${maxLength} characters.`)
  return value.trim()
}

function optionalText(body, key, label, maxLength = 2000) {
  if (!Object.hasOwn(body, key)) return undefined
  return requireText(body[key], label, maxLength)
}

function email(value) {
  if (typeof value !== 'string') throw httpError(400, 'Enter a valid email address.')
  const normalized = value.trim().toLowerCase()
  if (normalized.length > 254 || !EMAIL_PATTERN.test(normalized)) throw httpError(400, 'Enter a valid email address.')
  return normalized
}

function futureDate(value, label, optional = true) {
  if ((value === undefined || value === null || value === '') && optional) return null
  if (typeof value !== 'string') throw httpError(400, `${label} must be a valid future date.`)
  const date = new Date(value)
  if (Number.isNaN(date.getTime()) || date <= new Date()) {
    throw httpError(400, `${label} must be a valid future date.`)
  }
  return date.toISOString()
}

function validateUserUpdate(value) {
  const body = requireObject(value)
  const allowed = new Set(['name', 'email', 'role'])
  if (Object.keys(body).some((key) => !allowed.has(key))) throw httpError(400, 'Only name, email, and role can be edited here.')
  const result = {}
  if (Object.hasOwn(body, 'name')) result.name = requireText(body.name, 'Name', 120)
  if (Object.hasOwn(body, 'email')) result.email = email(body.email)
  if (Object.hasOwn(body, 'role')) {
    if (!ROLES.has(body.role)) throw httpError(400, 'Choose a supported account role.')
    result.role = body.role
  }
  if (!Object.keys(result).length) throw httpError(400, 'Provide at least one account change.')
  return result
}

function validateUserStatus(value) {
  const body = requireObject(value)
  if (Object.keys(body).some((key) => !['status', 'reason'].includes(key))) {
    throw httpError(400, 'Only status and reason are accepted.')
  }
  if (!USER_STATUSES.has(body.status)) throw httpError(400, 'Choose a supported account status.')
  const reason = body.status === 'active' ? null : requireText(body.reason, 'A reason', 500)
  return { status: body.status, reason }
}

function validateContentUpdate(value, kind) {
  const body = requireObject(value)
  const allowed = kind === 'listing'
    ? new Set(['title', 'category', 'description', 'serviceArea'])
    : new Set(['title', 'category', 'description', 'serviceAddress', 'providerId'])
  if (Object.keys(body).some((key) => !allowed.has(key))) throw httpError(400, 'The request contains unsupported content fields.')
  const result = {}
  if (Object.hasOwn(body, 'title')) result.title = requireText(body.title, 'Title', 160)
  if (Object.hasOwn(body, 'description')) result.description = requireText(body.description, 'Description', 4000)
  if (Object.hasOwn(body, 'category')) {
    if (!CATEGORIES.has(body.category)) throw httpError(400, 'Choose snow removal or landscaping.')
    result.category = body.category
  }
  if (Object.hasOwn(body, kind === 'listing' ? 'serviceArea' : 'serviceAddress')) {
    const key = kind === 'listing' ? 'serviceArea' : 'serviceAddress'
    result[kind === 'listing' ? 'serviceArea' : 'serviceAddress'] =
      requireText(body[key], kind === 'listing' ? 'Service area' : 'Service address', 240)
  }
  if (Object.hasOwn(body, 'providerId')) {
    result.providerId = body.providerId === null ? null : requireUuid(body.providerId, 'Provider ID')
  }
  if (!Object.keys(result).length) throw httpError(400, 'Provide at least one content change.')
  return result
}

function validateModeration(value) {
  const body = requireObject(value)
  if (Object.keys(body).some((key) => !['decision', 'reason'].includes(key))) {
    throw httpError(400, 'Only a moderation decision and reason are accepted.')
  }
  if (!CONTENT_DECISIONS.has(body.decision)) throw httpError(400, 'Choose approve, reject, or remove.')
  const reason = body.decision === 'approve' ? null : requireText(body.reason, 'A reason', 500)
  return {
    status: body.decision === 'approve' ? 'approved' : body.decision === 'reject' ? 'rejected' : 'removed',
    reason,
  }
}

function validateSubscription(value) {
  const body = requireObject(value)
  if (Object.keys(body).some((key) => !['status', 'waivedUntil'].includes(key))) {
    throw httpError(400, 'Only subscription status and waiver end date are accepted.')
  }
  if (!SUBSCRIPTION_STATUSES.has(body.status)) throw httpError(400, 'Choose a supported subscription status.')
  if (body.status === 'waived') {
    return {
      status: 'waived',
      waivedUntil: futureDate(body.waivedUntil, 'Waiver end date'),
    }
  }
  return { status: body.status, waivedUntil: null }
}

function validateInvite(value) {
  const body = requireObject(value)
  if (Object.keys(body).some((key) => !['email', 'access', 'expiresInDays'].includes(key))) {
    throw httpError(400, 'The invite request contains unsupported fields.')
  }
  const address = email(body.email)
  if (body.access !== undefined && (!body.access || typeof body.access !== 'object' || Array.isArray(body.access))) {
    throw httpError(400, 'Invite access must be an object.')
  }
  if (body.access && Object.keys(body.access).some((key) => !['subscription', 'waivedUntil'].includes(key))) {
    throw httpError(400, 'Invite access contains unsupported fields.')
  }
  const access = body.access?.subscription ?? 'standard'
  if (!INVITE_ACCESS.has(access)) throw httpError(400, 'Choose standard or waived subscription access.')
  const days = body.expiresInDays ?? 7
  if (!Number.isInteger(days) || days < 1 || days > 30) {
    throw httpError(400, 'Invite expiry must be a whole number from 1 to 30 days.')
  }
  const waivedUntil = access === 'waived'
    ? futureDate(body.access?.waivedUntil, 'Waiver end date')
    : null
  return { email: address, access, waivedUntil, expiresInDays: days }
}

function validateInviteAcceptance(value) {
  const body = requireObject(value)
  if (Object.keys(body).some((key) => !['token', 'name', 'password'].includes(key))) {
    throw httpError(400, 'The invitation request contains unsupported fields.')
  }
  const token = requireText(body.token, 'Invite token', 256)
  const name = requireText(body.name, 'Name', 120)
  if (typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 128) {
    throw httpError(400, 'Password must be between 12 and 128 characters.')
  }
  return { token, name, password: body.password }
}

function validateAdminLogin(value) {
  const body = requireObject(value)
  if (Object.keys(body).some((key) => !['email', 'password'].includes(key))) {
    throw httpError(400, 'Only email and password are accepted.')
  }
  if (typeof body.password !== 'string' || !body.password || body.password.length > 128) {
    throw httpError(400, 'Enter a valid email and password.')
  }
  return { email: email(body.email), password: body.password }
}

function validatePublicHousingRequest(value) {
  const body = requireObject(value)
  const allowed = new Set(['listingId', 'name', 'email', 'serviceAddress', 'description'])
  if (Object.keys(body).some((key) => !allowed.has(key))) {
    throw httpError(400, 'The service request contains unsupported fields.')
  }
  return {
    listingId: requireUuid(body.listingId, 'Listing ID'),
    name: requireText(body.name, 'Name', 120),
    email: email(body.email),
    serviceAddress: requireText(body.serviceAddress, 'Service address', 240),
    description: requireText(body.description, 'Request details', 2000),
  }
}

function validateStatus(value, allowedStatuses, label) {
  if (!allowedStatuses.has(value)) throw httpError(400, `Choose a supported ${label}.`)
  return value
}

module.exports = {
  CONTENT_DECISIONS,
  httpError,
  optionalText,
  requireObject,
  requireText,
  requireUuid,
  validateAdminLogin,
  validateContentUpdate,
  validateInvite,
  validateInviteAcceptance,
  validateModeration,
  validatePublicHousingRequest,
  validateStatus,
  validateSubscription,
  validateUserStatus,
  validateUserUpdate,
}
