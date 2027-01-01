require('dotenv').config({ path: require('path').join(__dirname, '.env') })
const express   = require('express')
const mongoose  = require('mongoose')
const cors      = require('cors')
const { MongoMemoryServer } = require('mongodb-memory-server')
const workerRoutes  = require('./routes/workers')
const productRoutes = require('./routes/products')
const orderRoutes   = require('./routes/orders')
const loanRoutes     = require('./routes/loans')
const intakeRoutes   = require('./routes/intake')
const { seedLoans }  = require('./seed.loans')
const { createHousingRouter } = require('./routes/housing')
const { createHotelRouter } = require('./routes/hotel')
const { MemoryHotelRepository, PostgresHotelRepository } = require('./repositories/hotel/hotelRepository')
const { MockPaymentProvider, PayMongoPaymentProvider } = require('./services/hotel/paymentProvider')
const { createPayMongoWebhookRouter } = require('./routes/hotelPayments')

const app  = express()
const PORT = process.env.PORT || 5000
const path = require('path')

// Middleware - Configure CORS for both local development and Azure deployment
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  process.env.FRONTEND_URL, // Azure deployed frontend URL
].filter(Boolean)

app.use(cors({ 
  origin: (origin, callback) => {
    // Allow requests from allowed origins or if no origin (same-origin requests from Azure)
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true)
    } else {
      callback(new Error('Not allowed by CORS'))
    }
  }
}))
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Frame-Options', 'DENY')
  next()
})

let hotelRepository
let paymentProvider
if (process.env.HOTEL_API_ENABLED === 'true') {
  hotelRepository = process.env.HOTEL_DATABASE_URL
    ? new PostgresHotelRepository(process.env.HOTEL_DATABASE_URL)
    : new MemoryHotelRepository()
  paymentProvider = process.env.HOTEL_PAYMENT_PROVIDER === 'paymongo'
    ? new PayMongoPaymentProvider({ secretKey: process.env.PAYMONGO_SECRET_KEY })
    : new MockPaymentProvider()
  app.use(
    '/api/hotel/webhooks/paymongo',
    express.raw({ type: 'application/json' }),
    createPayMongoWebhookRouter({
      webhookSecret: process.env.PAYMONGO_WEBHOOK_SECRET,
      paymentProvider,
    }),
  )
}

app.use(express.json({ limit: '100kb' }))

// Routes
app.use('/api/workers', workerRoutes)
app.use('/api/products', productRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/loans', loanRoutes)
app.use('/api/intake', intakeRoutes)
app.use('/api/housing', createHousingRouter())
if (process.env.HOTEL_API_ENABLED === 'true') {
  app.use('/api/hotel', createHotelRouter({ repository: hotelRepository, paymentProvider }))
}
if (process.env.MATH_TUTOR_API_ENABLED === 'true') {
  const { createMathTutorRouter } = require('./routes/mathTutor')
  app.use('/api/math-tutor', createMathTutorRouter())
}
app.get('/api/health', (_req, res) => {
  try {
    res.json({ status: 'ok', timestamp: new Date().toISOString() })
  } catch (err) {
    console.error('Health check error:', err)
    res.status(500).json({ status: 'error', message: err.message })
  }
})

// Serve static files from dist folder (production build)
app.use(express.static(path.join(__dirname, '../dist')))

// SPA fallback – serve index.html for all non-API routes
app.use((req, res) => {
  // Only serve index.html for non-API routes
  if (!req.path.startsWith('/api/')) {
    res.sendFile(path.join(__dirname, '../dist/index.html'))
  }
})

// Global error handler
app.use((err, req, res, next) => {
  console.error('Middleware error:', err)
  res.status(500).json({ 
    status: 'error', 
    message: err.message,
    path: req.path,
    method: req.method
  })
})

// Use MongoDB Memory Server only when no persistent URI is configured.
async function seedMinimumRecords(Model, records, identityField, label) {
  const count = await Model.countDocuments()
  if (count >= 20) return

  const existingIdentities = new Set(await Model.distinct(identityField))
  const missingRecords = records.filter((record) => !existingIdentities.has(record[identityField]))
  const toInsert = missingRecords.slice(0, 20 - count)

  if (toInsert.length > 0) {
    await Model.insertMany(toInsert)
    console.log(`Seeded ${toInsert.length} ${label}`)
  }
}

async function startServer() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
  if (mongoUri) {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 })
    console.log('MongoDB connected.')
    await seedLoans()
  } else {
    console.log('No persistent MongoDB URI configured — starting MongoDB Memory Server.')
    const memServer = await MongoMemoryServer.create()
    await mongoose.connect(memServer.getUri())
    await seedLoans()
    console.log('MongoDB Memory Server running.')
    console.log('⚠  Data is in-memory and will reset on server restart.')
    console.log('   Set MONGO_URI in server/.env to use a persistent database.')
  }

  const Worker = require('./models/WorkerManagement/Worker')
  const Product = require('./models/ECommerce/Product')
  await seedMinimumRecords(Worker, require('./seed.data'), 'email', 'workers')
  await seedMinimumRecords(Product, require('./seed.products'), 'name', 'products')

  app.listen(PORT, () => console.log(`Server running → http://localhost:${PORT}`))
  if (hotelRepository?.releaseExpiredHolds) {
    const sweep = setInterval(() => {
      hotelRepository.releaseExpiredHolds().catch((error) => {
        console.error('Hotel hold sweep failed:', error.message)
      })
    }, 60 * 1000)
    sweep.unref()
  }
}

startServer().catch((err) => { console.error(err); process.exit(1) })
