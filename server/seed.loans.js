const LoanUser = require('./models/LoanUser')
const LoanApplication = require('./models/LoanApplication')

const DEMO_USERS = [
  { _id: '000000000000000000000001', name: 'Avery Applicant', role: 'Applicant' },
  { _id: '000000000000000000000002', name: 'Morgan Officer', role: 'LoanOfficer' },
  { _id: '000000000000000000000003', name: 'Uma Underwriter', role: 'Underwriter' },
  { _id: '000000000000000000000004', name: 'Casey Approver', role: 'Approver' },
  { _id: '000000000000000000000005', name: 'Robin Admin', role: 'Admin' },
]

function audit(action, actor, from, to, reason = '') {
  return {
    actorId: actor._id,
    actorName: actor.name,
    role: actor.role,
    action,
    from,
    to,
    reason,
    at: new Date('2026-01-01T12:00:00.000Z'),
  }
}

function application(index, status, purpose, amountMinor, termMonths, grossMinor, debtsMinor, paymentMinor, extras = {}) {
  const applicant = DEMO_USERS[0]
  const officer = DEMO_USERS[1]
  const underwriter = DEMO_USERS[2]
  const dtiBasisPoints = Math.round(((debtsMinor + paymentMinor) * 10000) / grossMinor)

  const entries = [audit('create', applicant, 'Draft', 'Draft')]
  if (!['Draft'].includes(status)) entries.push(audit('submit', applicant, 'Draft', 'Submitted'))
  if (['UnderReview', 'PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)) entries.push(audit('verifyDocuments', officer, 'Submitted', 'UnderReview'))
  if (['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)) entries.push(audit(status === 'Disbursed' ? 'recommendApprove' : 'recommendApprove', underwriter, 'UnderReview', 'PendingApproval'))
  if (['Approved', 'Disbursed'].includes(status)) entries.push(audit('approve', DEMO_USERS[3], 'PendingApproval', 'Approved'))
  if (status === 'Declined') entries.push(audit('decline', DEMO_USERS[3], 'PendingApproval', 'Declined', 'Debt profile does not meet demo policy'))
  if (status === 'Disbursed') entries.push(audit('disburse', officer, 'Approved', 'Disbursed'))

  return {
    _id: `10000000000000000000000${index}`,
    reference: `LN-2026-${String(index).padStart(4, '0')}`,
    ownerId: applicant._id,
    ownerName: applicant.name,
    applicantName: 'Avery Applicant',
    purpose,
    amountMinor,
    termMonths,
    grossMonthlyIncomeMinor: grossMinor,
    monthlyDebtsMinor: debtsMinor,
    newMonthlyPaymentMinor: paymentMinor,
    dtiBasisPoints,
    riskFlag: dtiBasisPoints > 4000,
    status,
    version: entries.length + 1,
    createdById: applicant._id,
    verifiedById: ['UnderReview', 'PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status) ? officer._id : null,
    underwroteById: ['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status) ? underwriter._id : null,
    audit: entries,
    ...extras,
  }
}

async function seedLoans() {
  for (const user of DEMO_USERS) {
    await LoanUser.findByIdAndUpdate(user._id, user, { upsert: true, setDefaultsOnInsert: true })
  }

  const count = await LoanApplication.countDocuments()
  if (count > 0) return

  const applications = [
    application(1, 'Draft', 'Home renovation', 2500000, 36, 800000, 120000, 70000),
    application(2, 'Submitted', 'Small business inventory', 1800000, 24, 650000, 90000, 90000),
    application(3, 'UnderReview', 'Vehicle purchase', 3000000, 48, 900000, 180000, 130000),
    application(4, 'PendingApproval', 'Education financing', 1200000, 24, 600000, 70000, 45000),
    application(5, 'Approved', 'Medical expenses', 1500000, 18, 1000000, 90000, 60000),
    application(6, 'Declined', 'Debt consolidation', 2200000, 36, 550000, 220000, 80000),
    application(7, 'Disbursed', 'Equipment purchase', 4500000, 60, 1500000, 200000, 180000),
  ]

  await LoanApplication.insertMany(applications)
}

module.exports = { seedLoans, DEMO_USERS }
