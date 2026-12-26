require('dotenv').config({ path: require('node:path').join(__dirname, '.env') })
const mongoose = require('mongoose')
const HousingListing = require('./models/HousingAdmin/HousingListing')
const HousingSubscription = require('./models/HousingAdmin/HousingSubscription')
const HousingUser = require('./models/HousingAdmin/HousingUser')
const { hashPassword } = require('./services/housing/passwords')

const sampleProviders = [
  {
    id: '70000000-0000-4000-8000-000000000001',
    name: 'Alex Hart',
    email: 'alex.hart@example.test',
    listing: {
      id: '71000000-0000-4000-8000-000000000001',
      title: 'Seasonal lawn care',
      category: 'landscaping',
      description: 'Weekly mowing and edging for small and medium lawns.',
      serviceArea: 'West District',
      status: 'approved',
    },
  },
  {
    id: '70000000-0000-4000-8000-000000000002',
    name: 'Riley Jones',
    email: 'riley.jones@example.test',
    listing: {
      id: '71000000-0000-4000-8000-000000000002',
      title: 'Spring garden cleanup',
      category: 'landscaping',
      description: 'Debris removal, bed cleanup, and seasonal preparation.',
      serviceArea: 'Central District',
      status: 'approved',
    },
  },
  {
    id: '70000000-0000-4000-8000-000000000003',
    name: 'Drew Kim',
    email: 'drew.kim@example.test',
    listing: {
      id: '71000000-0000-4000-8000-000000000003',
      title: 'Snow plowing service',
      category: 'snow removal',
      description: 'Residential plowing after snowfall, with optional salting.',
      serviceArea: 'East District',
      status: 'approved',
    },
  },
  {
    id: '70000000-0000-4000-8000-000000000004',
    name: 'Sam Green',
    email: 'sam.green@example.test',
    listing: {
      id: '71000000-0000-4000-8000-000000000004',
      title: 'Driveway snow clearing',
      category: 'snow removal',
      description: 'Clear snow from residential driveways and walkways.',
      serviceArea: 'North District',
      status: 'pending',
    },
  },
]

async function seedHousing() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
  const email = process.env.HOUSING_ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.HOUSING_ADMIN_PASSWORD
  const name = (process.env.HOUSING_ADMIN_NAME || 'Housing Administrator').trim()
  if (!mongoUri) throw new Error('Set MONGO_URI or MONGODB_URI to a persistent MongoDB database.')
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error('Set HOUSING_ADMIN_EMAIL to a valid email address.')
  }
  if (!password || password.length < 12 || password.length > 128) {
    throw new Error('Set HOUSING_ADMIN_PASSWORD to a password between 12 and 128 characters.')
  }
  if (!name || name.length > 120) throw new Error('HOUSING_ADMIN_NAME must be between 1 and 120 characters.')

  await mongoose.connect(mongoUri)
  try {
    const existingAdmin = await HousingUser.findOne({ email })
    if (existingAdmin) {
      if (existingAdmin.role !== 'admin' || existingAdmin.status !== 'active') {
        throw new Error('The configured admin email belongs to an account that is not an active administrator.')
      }
    } else {
      await HousingUser.create({
        name,
        email,
        passwordHash: await hashPassword(password),
        role: 'admin',
        status: 'active',
      })
    }

    for (const providerSeed of sampleProviders) {
      let provider = await HousingUser.findOne({ email: providerSeed.email })
      if (!provider) {
        provider = await HousingUser.create({
          _id: providerSeed.id,
          name: providerSeed.name,
          email: providerSeed.email,
          role: 'provider',
          status: 'active',
        })
      }
      if (provider.role !== 'provider' || provider.status !== 'active') {
        throw new Error(`Sample provider ${providerSeed.email} must be an active provider.`)
      }

      const { id: listingId, ...listing } = providerSeed.listing
      await HousingListing.updateOne(
        { _id: listingId },
        { $setOnInsert: { ...listing, providerId: provider._id } },
        { upsert: true, runValidators: true },
      )
      await HousingSubscription.updateOne(
        { providerId: provider._id },
        { $setOnInsert: { providerId: provider._id, plan: 'Pro Monthly', status: 'trialing' } },
        { upsert: true, runValidators: true },
      )
    }
    console.log(`Housing admin ready: ${email}. Fictional sample providers and listings are available.`)
  } finally {
    await mongoose.disconnect()
  }
}

if (require.main === module) {
  seedHousing().catch((error) => {
    console.error('Housing seed failed:', error.message)
    process.exitCode = 1
  })
}

module.exports = { seedHousing }
