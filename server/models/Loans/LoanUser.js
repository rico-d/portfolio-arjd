const mongoose = require('mongoose')

const loanUserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ['Applicant', 'LoanOfficer', 'Underwriter', 'Approver', 'Admin'], required: true },
    approvalLimitMinor: { type: Number, default: null, min: 0 },
  },
  { timestamps: true }
)

module.exports = mongoose.model('LoanUser', loanUserSchema)
