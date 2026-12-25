const mongoose = require('mongoose')

const intakeUsageSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, immutable: true },
    month: { type: String, required: true },
    pagesProcessed: { type: Number, required: true, min: 0, default: 0 },
    documentsProcessed: { type: Number, required: true, min: 0, default: 0 },
    updatedAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
)

intakeUsageSchema.index({ tenantId: 1, month: 1 }, { unique: true })

module.exports = mongoose.model('IntakeUsage', intakeUsageSchema)
