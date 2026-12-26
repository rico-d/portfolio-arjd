const mongoose = require('mongoose')

const auditSchema = new mongoose.Schema(
  {
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    role: { type: String, required: true },
    action: { type: String, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    reason: { type: String, default: '' },
    at: { type: Date, required: true },
  },
  { _id: false }
)

const documentChecklistSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    label: { type: String, required: true },
    required: { type: Boolean, default: true },
    status: { type: String, enum: ['Missing', 'Uploaded'], default: 'Missing' },
    fileName: { type: String, default: '' },
    uploadedAt: { type: Date, default: null },
    uploadedById: { type: String, default: null },
  },
  { _id: false }
)

const documentSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 0 },
    uploadedAt: { type: Date, required: true },
    uploadedById: { type: String, required: true },
  },
  { _id: false }
)

const infoRequestSchema = new mongoose.Schema(
  {
    request: { type: String, required: true },
    requestedById: { type: String, required: true },
    requestedAt: { type: Date, required: true },
    reply: { type: String, default: '' },
    repliedAt: { type: Date, default: null },
  },
  { _id: false }
)

const internalNoteSchema = new mongoose.Schema(
  {
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    role: { type: String, required: true },
    note: { type: String, required: true },
    at: { type: Date, required: true },
  },
  { _id: false }
)

const riskFlagSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    label: { type: String, required: true },
    rule: { type: String, required: true },
  },
  { _id: false }
)

const riskAssessmentSchema = new mongoose.Schema(
  {
    dtiBasisPoints: { type: Number, required: true },
    dtiBreakdown: {
      grossMonthlyIncomeMinor: { type: Number, required: true },
      monthlyDebtsMinor: { type: Number, required: true },
      newMonthlyPaymentMinor: { type: Number, required: true },
      totalMonthlyObligationMinor: { type: Number, required: true },
    },
    loanToIncomeBasisPoints: { type: Number, required: true },
    flags: { type: [riskFlagSchema], default: [] },
  },
  { _id: false }
)

const underwritingSchema = new mongoose.Schema(
  {
    recommendation: {
      type: String,
      enum: ['Approve', 'Decline', 'ApproveWithConditions'],
      required: true,
    },
    rationale: { type: String, required: true },
    conditions: { type: [String], default: [] },
    recommendedById: { type: String, required: true },
    recommendedByName: { type: String, required: true },
    recommendedAt: { type: Date, required: true },
  },
  { _id: false }
)

const approvalRecordSchema = new mongoose.Schema(
  {
    approverId: { type: String, required: true },
    approverName: { type: String, required: true },
    approvalLimitMinor: { type: Number, required: true, min: 0 },
    approvedAt: { type: Date, required: true },
  },
  { _id: false }
)

const approvalConditionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true },
    cleared: { type: Boolean, default: false },
    clearedById: { type: String, default: null },
    clearedAt: { type: Date, default: null },
  },
  { _id: false }
)

const completenessChecklistSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    required: { type: Boolean, default: true },
    complete: { type: Boolean, default: false },
  },
  { _id: false }
)

const loanApplicationSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true, trim: true },
    ownerId: { type: String, required: true },
    ownerName: { type: String, required: true, trim: true },
    applicantName: { type: String, required: true, trim: true },
    purpose: { type: String, required: true, trim: true },
    amountMinor: { type: Number, required: true, min: 1 },
    termMonths: { type: Number, required: true, min: 1 },
    grossMonthlyIncomeMinor: { type: Number, required: true, min: 1 },
    monthlyDebtsMinor: { type: Number, required: true, min: 0 },
    newMonthlyPaymentMinor: { type: Number, required: true, min: 0 },
    dtiBasisPoints: { type: Number, required: true, min: 0 },
    riskFlag: { type: Boolean, required: true, default: false },
    riskAssessment: { type: riskAssessmentSchema, default: null },
    underwriting: { type: underwritingSchema, default: null },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'UnderReview', 'InfoRequested', 'PendingApproval', 'Approved', 'Declined', 'Disbursed', 'Withdrawn'],
      required: true,
      default: 'Draft',
    },
    version: { type: Number, required: true, default: 1 },
    createdById: { type: String, required: true },
    verifiedById: { type: String, default: null },
    underwroteById: { type: String, default: null },
    claimedById: { type: String, default: null },
    claimedByName: { type: String, default: '' },
    claimedAt: { type: Date, default: null },
    statusEnteredAt: { type: Date, required: true, default: Date.now },
    infoRequest: { type: infoRequestSchema, default: null },
    documentChecklist: { type: [documentChecklistSchema], default: [] },
    documents: { type: [documentSchema], default: [] },
    completenessChecklist: { type: [completenessChecklistSchema], default: [] },
    approvalRecords: { type: [approvalRecordSchema], default: [] },
    approvalConditions: { type: [approvalConditionSchema], default: [] },
    internalNotes: { type: [internalNoteSchema], default: [] },
    audit: { type: [auditSchema], default: [] },
  },
  { timestamps: true }
)

module.exports = mongoose.model('LoanApplication', loanApplicationSchema)
