const mongoose = require('mongoose')

const extractedFieldSchema = new mongoose.Schema(
  {
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    originalValue: { type: mongoose.Schema.Types.Mixed, default: null },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    sourceDoc: { type: String, required: true },
    evidence: { type: String, default: '' },
    sourceFileName: { type: String, default: '' },
    sourcePage: { type: Number, default: 1, min: 1 },
    sourceSearchText: { type: String, default: '' },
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
    actorId: { type: String, default: '' },
    actorName: { type: String, default: '' },
    role: { type: String, default: '' },
    from: { type: String, default: '' },
    to: { type: String, default: '' },
    reason: { type: String, default: '' },
    before: { type: mongoose.Schema.Types.Mixed, default: null },
    after: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
)

const findingSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    severity: { type: String, enum: ['warning', 'blocked'], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    field: { type: String, required: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    resolution: {
      status: { type: String, enum: ['Open', 'Resolved', 'Overridden'], default: 'Open' },
      reason: { type: String, default: '' },
      resolvedById: { type: String, default: '' },
      resolvedByName: { type: String, default: '' },
      role: { type: String, default: '' },
      at: { type: Date, default: null },
    },
  },
  { _id: false }
)

const comparisonSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    label: { type: String, required: true },
    declared: { type: mongoose.Schema.Types.Mixed, default: null },
    extracted: { type: mongoose.Schema.Types.Mixed, default: null },
    status: { type: String, enum: ['match', 'mismatch', 'missing'], required: true },
  },
  { _id: false }
)

const checklistSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    required: { type: Boolean, default: true },
    complete: { type: Boolean, default: false },
  },
  { _id: false }
)

const approvalRecordSchema = new mongoose.Schema(
  {
    approverId: { type: String, required: true },
    approverName: { type: String, required: true },
    decision: { type: String, enum: ['Approved', 'Rejected'], required: true },
    comment: { type: String, default: '' },
    signatureConfirmed: { type: Boolean, required: true },
    at: { type: Date, required: true },
  },
  { _id: false }
)

const packageDocumentSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true },
    documentType: {
      type: String,
      enum: ['payslip', 'identity', 'bank_statement'],
      required: true,
    },
    hash: { type: String, required: true },
    size: { type: Number, required: true, min: 0 },
    uploadedAt: { type: Date, required: true },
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
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'InReview', 'Underwriting', 'PendingApproval', 'Approved', 'Rejected', 'ReturnedForInfo', 'draft', 'confirmed'],
      required: true,
      default: 'Draft',
    },
    ownerId: { type: String, default: '' },
    ownerName: { type: String, default: '' },
    createdById: { type: String, default: '' },
    createdByName: { type: String, default: '' },
    processedById: { type: String, default: '' },
    processedByName: { type: String, default: '' },
    underwroteById: { type: String, default: '' },
    underwroteByName: { type: String, default: '' },
    version: { type: Number, required: true, default: 1, min: 1 },
    documentChecklist: {
      type: [checklistSchema],
      default: [
        { key: 'income', label: 'Income evidence', required: true, complete: false },
        { key: 'identity', label: 'Identity document', required: false, complete: false },
        { key: 'debt', label: 'Debt statement', required: false, complete: false },
      ],
    },
    requestedItems: { type: [String], default: [] },
    infoRequest: {
      requestedItems: { type: [String], default: [] },
      request: { type: String, default: '' },
      requestedById: { type: String, default: '' },
      requestedAt: { type: Date, default: null },
      reply: { type: String, default: '' },
      repliedAt: { type: Date, default: null },
    },
    underwriting: {
      recommendation: {
        type: String,
        enum: ['', 'Approve', 'Decline', 'ApproveWithConditions'],
        default: '',
      },
      rationale: { type: String, default: '' },
      conditions: { type: [String], default: [] },
      recommendedById: { type: String, default: '' },
      recommendedByName: { type: String, default: '' },
      recommendedAt: { type: Date, default: null },
    },
    approvalRecords: { type: [approvalRecordSchema], default: [] },
    packageDocuments: { type: [packageDocumentSchema], default: [] },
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
    summary: {
      status: { type: String, enum: ['Clear', 'Needs review', 'Blocked'], required: true },
      findingCount: { type: Number, required: true, min: 0 },
      overallConfidence: { type: Number, required: true, min: 0, max: 1 },
    },
    findings: { type: [findingSchema], default: [] },
    comparisons: { type: [comparisonSchema], default: [] },
    ruleVersion: { type: String, required: true },
    sourceFileName: { type: String, default: '' },
    audit: { type: [auditSchema], default: [] },
    createdAt: { type: Date, required: true, default: Date.now, expires: 86400 },
  },
  { versionKey: false }
)

module.exports = mongoose.model('IntakeCase', intakeCaseSchema)
