const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')

const housingSubscriptionSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    providerId: { type: String, required: true, unique: true, ref: 'HousingUser' },
    plan: { type: String, required: true, default: 'Pro Monthly', maxlength: 80 },
    status: { type: String, required: true, enum: ['active', 'trialing', 'past_due', 'canceled', 'waived'], default: 'trialing' },
    currentPeriodEndsAt: { type: Date, default: null },
    waivedBy: { type: String, default: null, ref: 'HousingUser' },
    waivedUntil: { type: Date, default: null },
    createdBy: { type: String, default: null },
    updatedBy: { type: String, default: null },
    lastActionReason: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true, collection: 'housing_subscriptions' },
)

housingSubscriptionSchema.index({ status: 1 })

module.exports = mongoose.model('HousingSubscription', housingSubscriptionSchema)
