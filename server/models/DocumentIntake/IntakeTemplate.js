const mongoose = require('mongoose')

const intakeTemplateSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, immutable: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    documentType: {
      type: String,
      enum: ['invoice', 'receipt', 'contract', 'form', 'id', 'payslip', 'other'],
      required: true,
    },
    fields: { type: [String], required: true, validate: (fields) => fields.length > 0 && fields.length <= 30 },
    createdAt: { type: Date, required: true, default: Date.now },
    updatedAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false },
)

intakeTemplateSchema.index({ tenantId: 1, documentType: 1, name: 1 }, { unique: true })

module.exports = mongoose.model('IntakeTemplate', intakeTemplateSchema)
