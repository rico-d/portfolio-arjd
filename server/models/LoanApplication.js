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
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'UnderReview', 'PendingApproval', 'Approved', 'Declined', 'Disbursed', 'Withdrawn'],
      required: true,
      default: 'Draft',
    },
    version: { type: Number, required: true, default: 1 },
    createdById: { type: String, required: true },
    verifiedById: { type: String, default: null },
    underwroteById: { type: String, default: null },
    audit: { type: [auditSchema], default: [] },
  },
  { timestamps: true }
)

module.exports = mongoose.model('LoanApplication', loanApplicationSchema)
