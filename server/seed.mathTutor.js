require('dotenv').config({ path: require('path').join(__dirname, '.env') })
const mongoose = require('mongoose')
const { MathTutorUser } = require('./models/MathTutor/MathTutor')
const { hashPassword } = require('./services/housing/passwords')

async function main() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI
  const name = (process.env.MATH_TUTOR_TEACHER_NAME || '').trim()
  const username = (process.env.MATH_TUTOR_TEACHER_USERNAME || '').toLowerCase()
  const password = process.env.MATH_TUTOR_TEACHER_PASSWORD
  if (!uri) throw new Error('Configure the existing MONGO_URI or MONGODB_URI.')
  if (!name || name.length > 120 || !/^[a-z0-9._-]{3,48}$/.test(username)
    || typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new Error('Configure a teacher name, username and password of 12-128 characters.')
  }
  await mongoose.connect(uri)
  try {
    if (await MathTutorUser.exists({ username })) throw new Error('That username already exists; no account was changed.')
    await MathTutorUser.create({ name, username, passwordHash: await hashPassword(password), role: 'teacher' })
    console.log('Math Tutor teacher created.')
  } finally {
    await mongoose.disconnect()
  }
}

main().catch((err) => { console.error(err.message); process.exitCode = 1 })
