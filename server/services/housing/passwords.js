const crypto = require('node:crypto')

const KEY_LENGTH = 64
const SCRYPT_OPTIONS = { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }

function deriveKey(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (error, key) => {
      if (error) return reject(error)
      resolve(key)
    })
  })
}

async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new Error('Password must be between 12 and 128 characters.')
  }
  const salt = crypto.randomBytes(16)
  const derivedKey = await deriveKey(password, salt)
  return `scrypt-v1$${salt.toString('base64url')}$${derivedKey.toString('base64url')}`
}

async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || password.length > 128) return false

  const parts = typeof storedHash === 'string' ? storedHash.split('$') : []
  const salt = parts[0] === 'scrypt-v1' ? Buffer.from(parts[1] || '', 'base64url') : Buffer.alloc(16)
  const expected = parts[0] === 'scrypt-v1' ? Buffer.from(parts[2] || '', 'base64url') : Buffer.alloc(KEY_LENGTH)
  const validHash = parts[0] === 'scrypt-v1' && salt.length === 16 && expected.length === KEY_LENGTH
  const actual = await deriveKey(password, validHash ? salt : Buffer.alloc(16))
  return validHash && crypto.timingSafeEqual(actual, expected)
}

module.exports = { hashPassword, verifyPassword }
