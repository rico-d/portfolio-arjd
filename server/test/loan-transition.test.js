const test = require('node:test')
const assert = require('node:assert/strict')
const {
  planTransition,
  validateLoanSettings,
  calculateLoanDashboard,
  calculateDtiBasisPoints,
  calculateMonthlyPaymentMinor,
  calculateRiskAssessment,
} = require('../domain/loanWorkflow')

const applicant = { id: 'applicant-1', name: 'Avery Applicant', role: 'Applicant' }
const officer = { id: 'officer-1', name: 'Morgan Officer', role: 'LoanOfficer' }
const underwriter = { id: 'underwriter-1', name: 'Uma Underwriter', role: 'Underwriter' }
const approver = { id: 'approver-1', name: 'Casey Approver', role: 'Approver', approvalLimitMinor: 2000000 }
const secondApprover = { id: 'approver-2', name: 'Jordan Approver', role: 'Approver', approvalLimitMinor: 5000000 }
const admin = { id: 'admin-1', name: 'Robin Admin', role: 'Admin' }

function application(overrides = {}) {
  return {
    ownerId: applicant.id,
    status: 'Draft',
    createdById: applicant.id,
    verifiedById: null,
    underwroteById: null,
    claimedById: null,
    amountMinor: 1200000,
    approvalRecords: [],
    approvalConditions: [],
    underwriting: { recommendation: 'Approve' },
    completenessChecklist: [
      { key: 'identity', required: true, complete: true },
      { key: 'income', required: true, complete: true },
      { key: 'debt', required: true, complete: true },
      { key: 'purpose', required: true, complete: true },
    ],
    infoRequest: null,
    ...overrides,
  }
}

test('all listed transitions are allowed in their listed states', () => {
  const pending = {
    status: 'PendingApproval',
    createdById: applicant.id,
    verifiedById: officer.id,
    underwroteById: underwriter.id,
  }
  const cases = [
    ['submit', application(), applicant, '', 'Submitted'],
    ['withdraw', application({ status: 'Draft' }), applicant, '', 'Withdrawn'],
    ['withdraw', application({ status: 'Submitted' }), applicant, '', 'Withdrawn'],
    ['claim', application({ status: 'Submitted' }), officer, '', 'same'],
    ['release', application({ status: 'Submitted', claimedById: officer.id }), officer, '', 'same'],
    ['requestInfo', application({ status: 'Submitted' }), officer, 'Please provide evidence', 'InfoRequested'],
    ['replyInfo', application({ status: 'InfoRequested' }), applicant, 'I have provided the evidence', 'InfoRequested'],
    ['resubmit', application({ status: 'InfoRequested', infoRequest: { reply: 'I have provided the evidence' } }), applicant, '', 'Submitted'],
    ['verifyDocuments', application({ status: 'Submitted' }), officer, '', 'UnderReview'],
    ['return', application({ status: 'Submitted' }), officer, 'Needs correction', 'Draft'],
    ['return', application({ status: 'UnderReview' }), underwriter, 'Update documents', 'Draft'],
    ['recommendApprove', application({ status: 'UnderReview' }), underwriter, 'Risk profile supports approval', 'PendingApproval'],
    ['recommendDecline', application({ status: 'UnderReview' }), underwriter, 'Debt burden is too high', 'PendingApproval'],
    ['sendBackToOfficer', application({ status: 'UnderReview' }), underwriter, 'Officer should verify the documents', 'Submitted'],
    ['approve', application(pending), approver, '', 'Approved'],
    ['decline', application(pending), approver, 'Insufficient capacity', 'Declined'],
    ['sendBackToUnderwriter', application(pending), approver, 'Needs a revised underwriting review', 'UnderReview'],
    ['disburse', application({ status: 'Approved' }), officer, '', 'Disbursed'],
  ]

  for (const [action, app, actor, reason, expected] of cases) {
    assert.equal(planTransition(app, actor, action, reason).to, expected, action)
  }
})

test('wrong roles are rejected for every listed action', () => {
  const cases = [
    ['submit', application(), officer, ''],
    ['withdraw', application({ status: 'Submitted' }), underwriter, ''],
    ['claim', application({ status: 'Submitted' }), underwriter, ''],
    ['release', application({ status: 'Submitted', claimedById: officer.id }), underwriter, ''],
    ['requestInfo', application({ status: 'Submitted' }), applicant, 'Please provide evidence'],
    ['replyInfo', application({ status: 'InfoRequested' }), officer, 'I have provided the evidence'],
    ['resubmit', application({ status: 'InfoRequested', infoRequest: { reply: 'I have provided the evidence' } }), officer, ''],
    ['verifyDocuments', application({ status: 'Submitted' }), underwriter, ''],
    ['return', application({ status: 'Submitted' }), applicant, 'Needs correction'],
    ['recommendApprove', application({ status: 'UnderReview' }), officer, ''],
    ['recommendDecline', application({ status: 'UnderReview' }), officer, ''],
    ['recommendApproveWithConditions', application({ status: 'UnderReview' }), officer, ''],
    ['sendBackToOfficer', application({ status: 'UnderReview' }), officer, 'Officer should verify the documents'],
    ['approve', application({ status: 'PendingApproval' }), underwriter, ''],
    ['decline', application({ status: 'PendingApproval' }), underwriter, 'Insufficient capacity'],
    ['sendBackToUnderwriter', application({ status: 'PendingApproval' }), underwriter, 'Needs revision'],
    ['clearCondition', application({ status: 'Approved', approvalConditions: [{ id: 'condition-1', cleared: false }] }), underwriter, ''],
    ['disburse', application({ status: 'Approved' }), underwriter, ''],
  ]

  for (const [action, app, actor, reason] of cases) {
    assert.equal(planTransition(app, actor, action, reason).status, 403, action)
  }
  assert.equal(planTransition(application(), admin, 'submit').status, 403)
})

test('wrong states are rejected for every listed action', () => {
  const cases = [
    ['submit', application({ status: 'Approved' }), applicant, ''],
    ['withdraw', application({ status: 'Approved' }), applicant, ''],
    ['claim', application({ status: 'Draft' }), officer, ''],
    ['release', application({ status: 'Draft', claimedById: officer.id }), officer, ''],
    ['requestInfo', application({ status: 'Draft' }), officer, 'Please provide evidence'],
    ['replyInfo', application({ status: 'Draft' }), applicant, 'I have provided the evidence'],
    ['resubmit', application({ status: 'Draft' }), applicant, ''],
    ['verifyDocuments', application({ status: 'Draft' }), officer, ''],
    ['return', application({ status: 'Approved' }), officer, 'Needs correction'],
    ['recommendApprove', application({ status: 'Draft' }), underwriter, ''],
    ['recommendDecline', application({ status: 'Draft' }), underwriter, ''],
    ['recommendApproveWithConditions', application({ status: 'Draft' }), underwriter, ''],
    ['sendBackToOfficer', application({ status: 'Draft' }), underwriter, 'Officer should verify the documents'],
    ['approve', application({ status: 'Draft' }), approver, ''],
    ['decline', application({ status: 'Draft' }), approver, 'Insufficient capacity'],
    ['sendBackToUnderwriter', application({ status: 'Draft' }), approver, 'Needs revision'],
    ['clearCondition', application({ status: 'Draft', approvalConditions: [{ id: 'condition-1', cleared: false }] }), approver, ''],
    ['disburse', application({ status: 'PendingApproval' }), officer, ''],
  ]

  for (const [action, app, actor, reason] of cases) {
    assert.equal(planTransition(app, actor, action, reason).status, 409, action)
  }
  assert.equal(planTransition(application(), applicant, 'unknown').status, 409)
})

test('ownership and maker-checker conflicts are rejected', () => {
  assert.equal(planTransition(application({ ownerId: 'applicant-2' }), applicant, 'submit').status, 403)

  for (const field of ['createdById', 'verifiedById', 'underwroteById']) {
    const pending = application({
      status: 'PendingApproval',
      createdById: applicant.id,
      verifiedById: officer.id,
      underwroteById: underwriter.id,
      [field]: approver.id,
    })
    assert.equal(planTransition(pending, approver, 'approve').status, 403, field)
  }
})

test('return and decline require reasons', () => {
  assert.equal(planTransition(application({ status: 'Submitted' }), officer, 'return', '').status, 400)
  assert.equal(planTransition(application({ status: 'PendingApproval' }), approver, 'decline', '   ').status, 400)
  assert.equal(planTransition(application({ status: 'Submitted' }), officer, 'requestInfo', '').status, 400)
  assert.equal(planTransition(application({ status: 'InfoRequested' }), applicant, 'replyInfo', '').status, 400)
  assert.equal(planTransition(application({ status: 'UnderReview' }), underwriter, 'recommendApprove', '').status, 400)
  assert.equal(planTransition(application({ status: 'UnderReview' }), underwriter, 'recommendDecline', '').status, 400)
  assert.equal(planTransition(application({ status: 'UnderReview' }), underwriter, 'sendBackToOfficer', '').status, 400)
  assert.equal(planTransition(application({ status: 'PendingApproval' }), approver, 'sendBackToUnderwriter', '').status, 400)
})

test('approval limits require a distinct second approver above the first limit', () => {
  const overLimit = application({
    status: 'PendingApproval',
    amountMinor: 2500000,
  })
  const first = planTransition(overLimit, approver, 'approve')
  assert.equal(first.to, 'PendingApproval')
  assert.equal(first.approvalRecord.approverId, approver.id)

  const awaitingSecond = application({
    status: 'PendingApproval',
    amountMinor: 2500000,
    approvalRecords: [first.approvalRecord],
  })
  assert.equal(planTransition(awaitingSecond, approver, 'approve').status, 403)
  assert.equal(planTransition(awaitingSecond, secondApprover, 'approve').to, 'Approved')
  assert.equal(planTransition(awaitingSecond, {
    ...secondApprover,
    approvalLimitMinor: 2000000,
  }, 'approve').status, 403)
})

test('approval override requires a reason when approving against decline', () => {
  const pending = application({
    status: 'PendingApproval',
    underwriting: { recommendation: 'Decline' },
  })
  assert.equal(planTransition(pending, approver, 'approve', '').status, 400)
  assert.equal(planTransition(pending, approver, 'approve', 'Policy exception approved').to, 'Approved')
})

test('clearing conditions is separate from status transitions', () => {
  const app = application({
    status: 'Approved',
    approvalConditions: [{ id: 'condition-1', cleared: false }],
  })
  const plan = planTransition(app, approver, 'clearCondition', '', { conditionId: 'condition-1' })
  assert.equal(plan.to, 'same')
  assert.equal(plan.clearConditionId, 'condition-1')
  assert.equal(planTransition(app, approver, 'clearCondition', '', { conditionId: 'missing' }).status, 409)
  assert.equal(planTransition(application({
    status: 'Approved',
    approvalConditions: [{ id: 'condition-1', cleared: true }],
  }), approver, 'clearCondition', '', { conditionId: 'condition-1' }).status, 409)
})

test('disbursement requires every approval condition to be cleared', () => {
  const blocked = application({
    status: 'Approved',
    approvalConditions: [{ id: 'condition-1', cleared: false }],
  })
  assert.equal(planTransition(blocked, officer, 'disburse').status, 409)
  assert.equal(planTransition(application({
    status: 'Approved',
    approvalConditions: [{ id: 'condition-1', cleared: true }],
  }), officer, 'disburse').to, 'Disbursed')
})

test('conditional approval requires rationale and conditions', () => {
  const app = application({ status: 'UnderReview' })
  assert.equal(planTransition(app, underwriter, 'recommendApproveWithConditions', '', { conditions: ['Provide proof'] }).status, 400)
  assert.equal(planTransition(app, underwriter, 'recommendApproveWithConditions', 'Approve with safeguards', { conditions: [] }).status, 400)
  const plan = planTransition(app, underwriter, 'recommendApproveWithConditions', 'Approve with safeguards', {
    conditions: ['Provide proof', '  ', 'Maintain reserves'],
  })
  assert.equal(plan.to, 'PendingApproval')
  assert.equal(plan.recommendation, 'ApproveWithConditions')
  assert.deepEqual(plan.conditions, ['Provide proof', 'Maintain reserves'])
})

test('resubmit requires a saved applicant reply', () => {
  assert.equal(planTransition(application({ status: 'InfoRequested', infoRequest: { reply: '' } }), applicant, 'resubmit').status, 409)
})

test('claim and release are separated by officer ownership', () => {
  assert.equal(planTransition(application({ status: 'Submitted', claimedById: officer.id }), officer, 'claim').status, 409)
  assert.equal(planTransition(application({ status: 'Submitted', claimedById: underwriter.id }), officer, 'release').status, 403)
  assert.equal(planTransition(application({ status: 'Submitted' }), officer, 'release').status, 409)
})

test('underwriting requires a complete checklist', () => {
  const incomplete = application({
    status: 'Submitted',
    completenessChecklist: [
      { key: 'identity', required: true, complete: true },
      { key: 'income', required: true, complete: false },
    ],
  })
  assert.equal(planTransition(incomplete, officer, 'verifyDocuments').status, 409)
  assert.equal(planTransition(application({ status: 'Submitted' }), officer, 'verifyDocuments').to, 'UnderReview')
})

test('DTI flag is above 40 percent only, without auto-decline', () => {
  assert.equal(calculateDtiBasisPoints(100000, 30000, 9000), 3900)
  assert.equal(calculateDtiBasisPoints(100000, 30000, 10000), 4000)
  assert.equal(calculateDtiBasisPoints(100000, 30000, 10010), 4001)
})

test('monthly payment uses amortization and handles zero interest', () => {
  assert.equal(calculateMonthlyPaymentMinor(1200000, 12, 0), 100000)
  assert.equal(calculateMonthlyPaymentMinor(1200000, 12, 720), 103943)
  assert.equal(calculateMonthlyPaymentMinor(1200000, 0, 720), null)
})

test('risk assessment uses fixed explainable rules', () => {
  const assessment = calculateRiskAssessment({
    grossMonthlyIncomeMinor: 100000,
    monthlyDebtsMinor: 30000,
    newMonthlyPaymentMinor: 10010,
    amountMinor: 5000000,
  })

  assert.equal(assessment.dtiBasisPoints, 4001)
  assert.equal(assessment.loanToIncomeBasisPoints, 41667)
  assert.deepEqual(assessment.flags.map((flag) => flag.code), [
    'DTI_ABOVE_40',
    'LOAN_TO_INCOME_ABOVE_4X',
  ])
  assert.equal(assessment.flags[0].rule, '(monthly debts + estimated payment) / gross monthly income > 40%')
})

test('loan settings validation accepts complete limits and rejects invalid limits', () => {
  const valid = {
    annualRateBasisPoints: 720,
    dtiThresholdBasisPoints: 4000,
    amountMinorMin: 1,
    amountMinorMax: 1000000000,
    termMonthsMin: 1,
    termMonthsMax: 360,
    approvalLimits: {
      'approver-1': 2000000,
      'approver-2': 5000000,
    },
  }
  assert.equal(validateLoanSettings(valid, ['approver-1', 'approver-2']).ok, true)
  assert.equal(validateLoanSettings({
    ...valid,
    amountMinorMax: 0,
  }, ['approver-1', 'approver-2']).ok, false)
  assert.equal(validateLoanSettings({
    ...valid,
    termMonthsMax: 361,
  }, ['approver-1', 'approver-2']).ok, false)
  assert.equal(validateLoanSettings({
    ...valid,
    approvalLimits: { 'approver-1': 2000000 },
  }, ['approver-1', 'approver-2']).ok, false)
})

test('dashboard metrics count statuses, average age, overdue items, and approval rate', () => {
  const now = Date.parse('2026-01-10T00:00:00.000Z')
  const dashboard = calculateLoanDashboard([
    { _id: '1', status: 'Submitted', statusEnteredAt: '2026-01-01T00:00:00.000Z' },
    { _id: '2', status: 'Submitted', statusEnteredAt: '2026-01-08T00:00:00.000Z' },
    {
      _id: '3',
      status: 'Approved',
      statusEnteredAt: '2026-01-09T00:00:00.000Z',
      audit: [
        { from: 'Draft', to: 'Draft', at: '2026-01-01T00:00:00.000Z' },
        { from: 'Draft', to: 'Submitted', at: '2026-01-02T00:00:00.000Z' },
        { from: 'Submitted', to: 'UnderReview', at: '2026-01-03T00:00:00.000Z' },
        { from: 'UnderReview', to: 'PendingApproval', at: '2026-01-04T00:00:00.000Z' },
        { from: 'PendingApproval', to: 'Approved', at: '2026-01-05T00:00:00.000Z' },
      ],
    },
    { _id: '4', status: 'Declined', statusEnteredAt: '2026-01-09T00:00:00.000Z' },
  ], now)
  assert.equal(dashboard.countByStatus.Submitted, 2)
  assert.equal(dashboard.averageMinutesByStatus.Submitted, 5760)
  assert.equal(dashboard.averageMinutesByStatus.Draft, 1440)
  assert.equal(dashboard.overdueCount, 1)
  assert.deepEqual(dashboard.overdueApplicationIds, ['1'])
  assert.equal(dashboard.approvalRate, 50)
})
