const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')

const housingAuditLogSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    actorId: { type: String, default: null },
    action: { type: String, required: true, trim: true, maxlength: 120 },
    entityType: { type: String, required: true, enum: ['user', 'listing', 'jobRequest', 'subscription', 'invite'] },
    entityId: { type: String, required: true },
    details: { type: String, required: true, trim: true, maxlength: 500 },
    reason: { type: String, default: null, maxlength: 500 },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false, collection: 'housing_audit_log' },
)

housingAuditLogSchema.index({ createdAt: -1 })

module.exports = mongoose.model('HousingAuditLog', housingAuditLogSchema)
