const mongoose = require('mongoose')

const extractedFieldSchema = new mongoose.Schema(
  {
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    originalValue: { type: mongoose.Schema.Types.Mixed, default: null },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    sourceDoc: { type: String, required: true },
    evidence: { type: String, default: '' },
  },
  { _id: false }
)

const auditSchema = new mongoose.Schema(
  {
    at: { type: Date, required: true },
    actor: { type: String, required: true },
    action: { type: String, required: true },
    model: { type: String, required: true },
    promptVersion: { type: String, required: true },
    changes: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
)

const extractedSchema = new mongoose.Schema(
  {
    employeeName: { type: extractedFieldSchema, required: true },
    employer: { type: extractedFieldSchema, required: true },
    payPeriod: { type: extractedFieldSchema, required: true },
    grossPay: { type: extractedFieldSchema, required: true },
    netPay: { type: extractedFieldSchema, required: true },
    payFrequency: { type: extractedFieldSchema, required: true },
    accountHolderName: { type: extractedFieldSchema, required: true },
    statementPeriod: { type: extractedFieldSchema, required: true },
    salaryDeposits: { type: extractedFieldSchema, required: true },
    recurringDebtPayments: { type: extractedFieldSchema, required: true },
  },
  { _id: false }
)

const intakeCaseSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, unique: true },
    status: { type: String, enum: ['draft', 'confirmed'], required: true, default: 'draft' },
    application: {
      fullName: { type: String, required: true, trim: true },
      employer: { type: String, required: true, trim: true },
      declaredMonthlyIncome: { type: Number, required: true, min: 0 },
      declaredMonthlyDebtPayments: { type: Number, required: true, min: 0 },
      requestedAmount: { type: Number, required: true, min: 1 },
      termMonths: { type: Number, required: true, min: 1 },
    },
    extracted: { type: extractedSchema, required: true },
    flags: { type: [{ code: String, severity: String, message: String }], default: [] },
    audit: { type: [auditSchema], default: [] },
    createdAt: { type: Date, required: true, default: Date.now, expires: 86400 },
  },
  { versionKey: false }
)

module.exports = mongoose.model('IntakeCase', intakeCaseSchema)
