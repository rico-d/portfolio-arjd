const crypto = require('node:crypto')
const { httpError } = require('../services/housing/validation')

function createRequireAdmin(repository) {
  return async function requireAdmin(req, _res, next) {
    const authorization = req.get('authorization') || ''
    const match = authorization.match(/^Bearer ([^\s]+)$/i)
    if (!match || !/^[A-Za-z0-9_-]{43}$/.test(match[1])) {
      return next(httpError(401, 'A valid administrator bearer token is required.'))
    }

    const tokenHash = crypto.createHash('sha256').update(match[1]).digest('hex')
    let session
    try {
      session = await repository.getSessionByTokenHash(tokenHash)
      if (!session) return next(httpError(401, 'The administrator session is invalid or expired.'))
      const user = await repository.getUser(session.userId)
      if (!user || user.status !== 'active') {
        return next(httpError(401, 'The administrator account is unavailable.'))
      }
      if (user.role !== 'admin') {
        return next(httpError(403, 'Housing administrator access is required.'))
      }

      req.housingAdmin = {
        id: user.id,
        email: user.email,
        name: user.name,
      }
      req.housingSessionTokenHash = tokenHash
      return next()
    } catch (error) {
      const unavailable = httpError(503, 'The administrator account could not be verified.')
      unavailable.cause = error
      return next(unavailable)
    }
  }
}

module.exports = { createRequireAdmin }
