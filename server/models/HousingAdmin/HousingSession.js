const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')

const housingSessionSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    userId: { type: String, required: true, ref: 'HousingUser' },
    tokenHash: { type: String, required: true, unique: true, match: /^[0-9a-f]{64}$/ },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false, collection: 'housing_sessions' },
)

housingSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
housingSessionSchema.index({ userId: 1, revokedAt: 1, expiresAt: 1 })

module.exports = mongoose.model('HousingSession', housingSessionSchema)
