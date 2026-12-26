const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')

const housingInviteSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    tokenHash: { type: String, required: true, unique: true, match: /^[0-9a-f]{64}$/ },
    accessSubscription: { type: String, required: true, enum: ['standard', 'waived'], default: 'standard' },
    waivedUntil: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
    status: { type: String, required: true, enum: ['pending', 'accepted', 'revoked', 'expired'], default: 'pending' },
    createdBy: { type: String, required: true, ref: 'HousingUser' },
    updatedBy: { type: String, required: true },
    acceptedBy: { type: String, default: null, ref: 'HousingUser' },
    acceptedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    lastActionReason: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true, collection: 'housing_invites' },
)

housingInviteSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
)
housingInviteSchema.index({ email: 1, status: 1 })

module.exports = mongoose.model('HousingInvite', housingInviteSchema)
