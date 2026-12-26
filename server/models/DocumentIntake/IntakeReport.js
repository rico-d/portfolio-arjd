const mongoose = require('mongoose')

const intakeReportSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true },
    tenantId: { type: String, required: true, immutable: true },
    analysisId: { type: String, required: true },
    name: { type: String, required: true, maxlength: 255 },
    version: { type: Number, required: true, min: 1 },
    format: { type: String, enum: ['pdf', 'json', 'csv'], required: true },
    contentType: { type: String, required: true },
    content: { type: Buffer, required: true, select: false },
    createdAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { versionKey: false },
)

intakeReportSchema.index(
  { tenantId: 1, analysisId: 1, version: 1 },
  { unique: true },
)
intakeReportSchema.index({ tenantId: 1, createdAt: -1 })

module.exports = mongoose.model('IntakeReport', intakeReportSchema)
