const LoanUser = require('./models/Loans/LoanUser')
const LoanApplication = require('./models/Loans/LoanApplication')
const { calculateRiskAssessment } = require('./domain/loanWorkflow')

const DEMO_USERS = [
  { _id: '000000000000000000000001', name: 'Avery Applicant', role: 'Applicant' },
  { _id: '000000000000000000000002', name: 'Morgan Officer', role: 'LoanOfficer' },
  { _id: '000000000000000000000003', name: 'Uma Underwriter', role: 'Underwriter' },
  { _id: '000000000000000000000004', name: 'Casey Approver', role: 'Approver', approvalLimitMinor: 2000000 },
  { _id: '000000000000000000000005', name: 'Jordan Approver', role: 'Approver', approvalLimitMinor: 5000000 },
  { _id: '000000000000000000000006', name: 'Robin Admin', role: 'Admin' },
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
  const approver = DEMO_USERS[3]
  const secondApprover = DEMO_USERS[4]
  const dtiBasisPoints = Math.round(((debtsMinor + paymentMinor) * 10000) / grossMinor)
  const riskAssessment = calculateRiskAssessment({
    grossMonthlyIncomeMinor: grossMinor,
    monthlyDebtsMinor: debtsMinor,
    newMonthlyPaymentMinor: paymentMinor,
    amountMinor,
  })

  const entries = [audit('create', applicant, 'Draft', 'Draft')]
  if (!['Draft'].includes(status)) entries.push(audit('submit', applicant, 'Draft', 'Submitted'))
  if (status === 'InfoRequested') entries.push(audit('requestInfo', DEMO_USERS[1], 'Submitted', 'InfoRequested', 'Please provide current income evidence'))
  if (['UnderReview', 'PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)) entries.push(audit('verifyDocuments', officer, 'Submitted', 'UnderReview'))
  if (['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)) entries.push(audit('recommendApprove', underwriter, 'UnderReview', 'PendingApproval'))
  if (status === 'Approved') entries.push(audit('approve', approver, 'PendingApproval', 'Approved'))
  if (status === 'Disbursed') {
    entries.push(audit('approve', approver, 'PendingApproval', 'PendingApproval'))
    entries.push(audit('approve', secondApprover, 'PendingApproval', 'Approved'))
  }
  if (status === 'Declined') entries.push(audit('decline', approver, 'PendingApproval', 'Declined', 'Debt profile does not meet demo policy'))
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
    riskAssessment,
    underwriting: ['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)
      ? {
          recommendation: 'Approve',
          rationale: 'Demo underwriting recommendation',
          conditions: ['Approved', 'Disbursed'].includes(status) ? ['Confirm final employment'] : [],
          recommendedById: underwriter._id,
          recommendedByName: underwriter.name,
          recommendedAt: new Date('2026-01-01T12:00:00.000Z'),
        }
      : null,
    status,
    version: entries.length + 1,
    createdById: applicant._id,
    verifiedById: ['UnderReview', 'PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status) ? officer._id : null,
    underwroteById: ['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status) ? underwriter._id : null,
    claimedById: null,
    claimedByName: '',
    claimedAt: null,
    statusEnteredAt: new Date('2026-01-01T12:00:00.000Z'),
    infoRequest: status === 'InfoRequested'
      ? {
          request: 'Please provide current income evidence',
          requestedById: DEMO_USERS[1]._id,
          requestedAt: new Date('2026-01-01T12:00:00.000Z'),
          reply: '',
          repliedAt: null,
        }
      : null,
    documentChecklist: [
      { type: 'identity', label: 'Identity document', required: true, status: 'Missing', fileName: '', uploadedAt: null, uploadedById: null },
      { type: 'income', label: 'Income evidence', required: true, status: 'Missing', fileName: '', uploadedAt: null, uploadedById: null },
      { type: 'debt', label: 'Debt statement', required: false, status: 'Missing', fileName: '', uploadedAt: null, uploadedById: null },
    ],
    documents: [],
    completenessChecklist: [
      { key: 'identity', label: 'Identity verified', required: true, complete: false },
      { key: 'income', label: 'Income verified', required: true, complete: false },
      { key: 'debt', label: 'Debt statement reviewed', required: true, complete: false },
      { key: 'purpose', label: 'Loan purpose confirmed', required: true, complete: false },
    ],
    approvalRecords: ['Approved', 'Disbursed'].includes(status)
      ? [
          {
            approverId: approver._id,
            approverName: approver.name,
            approvalLimitMinor: approver.approvalLimitMinor,
            approvedAt: new Date('2026-01-01T12:00:00.000Z'),
          },
          ...(status === 'Disbursed'
            ? [{
                approverId: secondApprover._id,
                approverName: secondApprover.name,
                approvalLimitMinor: secondApprover.approvalLimitMinor,
                approvedAt: new Date('2026-01-01T12:00:00.000Z'),
              }]
            : []),
        ]
      : [],
    approvalConditions: status === 'Approved'
      ? [{
          id: 'condition-employment',
          text: 'Confirm final employment',
          cleared: false,
          clearedById: null,
          clearedAt: null,
        }]
      : status === 'Disbursed'
        ? [{
            id: 'condition-employment',
            text: 'Confirm final employment',
            cleared: true,
            clearedById: approver._id,
            clearedAt: new Date('2026-01-01T12:00:00.000Z'),
          }]
        : [],
    internalNotes: [{
      actorId: DEMO_USERS[1]._id,
      actorName: DEMO_USERS[1].name,
      role: DEMO_USERS[1].role,
      note: 'Demo internal note',
      at: new Date('2026-01-01T12:00:00.000Z'),
    }],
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
    application(8, 'InfoRequested', 'Home office setup', 900000, 24, 700000, 80000, 40000),
  ]

  await LoanApplication.insertMany(applications)
}

module.exports = { seedLoans, DEMO_USERS }
