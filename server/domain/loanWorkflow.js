const allowedStatuses = new Set([
  'Draft', 'Submitted', 'UnderReview', 'InfoRequested', 'PendingApproval',
  'Approved', 'Declined', 'Disbursed', 'Withdrawn',
])

const ANNUAL_RATE_BPS = 100
const TERM_MONTHS_MIN = 1
const TERM_MONTHS_MAX = 360
const DEFAULT_LOAN_SETTINGS = Object.freeze({
  annualRateBasisPoints: ANNUAL_RATE_BPS,
  dtiThresholdBasisPoints: 4000,
  amountMinorMin: 1,
  amountMinorMax: 1000000000,
  totalAvailableFundsMinor: 100000000,
  termMonthsMin: TERM_MONTHS_MIN,
  termMonthsMax: TERM_MONTHS_MAX,
})
const OVERDUE_AFTER_MINUTES = 2880

const transitionTable = Object.freeze({
  submit: {
    roles: ['Applicant'],
    from: ['Draft'],
    to: 'Submitted',
    ownsApplication: true,
  },
  withdraw: {
    roles: ['Applicant'],
    from: ['Draft', 'Submitted'],
    to: 'Withdrawn',
    ownsApplication: true,
  },
  claim: {
    roles: ['LoanOfficer'],
    from: ['Submitted', 'UnderReview'],
    to: 'same',
    requiresUnclaimed: true,
    setClaimedById: true,
  },
  release: {
    roles: ['LoanOfficer'],
    from: ['Submitted', 'UnderReview'],
    to: 'same',
    requiresClaimedBy: true,
    clearClaimedById: true,
  },
  requestInfo: {
    roles: ['LoanOfficer'],
    from: ['Submitted', 'UnderReview'],
    to: 'InfoRequested',
    reasonRequired: true,
  },
  replyInfo: {
    roles: ['Applicant'],
    from: ['InfoRequested'],
    to: 'InfoRequested',
    ownsApplication: true,
    reasonRequired: true,
  },
  resubmit: {
    roles: ['Applicant'],
    from: ['InfoRequested'],
    to: 'Submitted',
    ownsApplication: true,
    requiresReply: true,
  },
  verifyDocuments: {
    roles: ['LoanOfficer'],
    from: ['Submitted'],
    to: 'UnderReview',
    setVerifiedById: true,
    requiresCompleteness: true,
    requiresMonthlyDebts: true,
  },
  return: {
    roles: ['LoanOfficer', 'Underwriter'],
    from: ['Submitted', 'UnderReview'],
    to: 'Draft',
    reasonRequired: true,
  },
  recommendApprove: {
    roles: ['Underwriter'],
    from: ['UnderReview'],
    to: 'PendingApproval',
    setUnderwroteById: true,
    reasonRequired: true,
    recommendation: 'Approve',
  },
  recommendDecline: {
    roles: ['Underwriter'],
    from: ['UnderReview'],
    to: 'PendingApproval',
    setUnderwroteById: true,
    reasonRequired: true,
    recommendation: 'Decline',
  },
  recommendApproveWithConditions: {
    roles: ['Underwriter'],
    from: ['UnderReview'],
    to: 'PendingApproval',
    setUnderwroteById: true,
    reasonRequired: true,
    requiresConditions: true,
    recommendation: 'ApproveWithConditions',
  },
  sendBackToOfficer: {
    roles: ['Underwriter'],
    from: ['UnderReview'],
    to: 'Submitted',
    reasonRequired: true,
  },
  approve: {
    roles: ['Approver'],
    from: ['PendingApproval'],
    to: 'dynamic',
    makerChecker: true,
    requiresApprovalLimit: true,
  },
  sendBackToUnderwriter: {
    roles: ['Approver'],
    from: ['PendingApproval'],
    to: 'UnderReview',
    reasonRequired: true,
  },
  clearCondition: {
    roles: ['Approver'],
    from: ['Approved'],
    to: 'same',
    requiresConditionId: true,
  },
  decline: {
    roles: ['Approver'],
    from: ['PendingApproval'],
    to: 'Declined',
    makerChecker: true,
    reasonRequired: true,
  },
  disburse: {
    roles: ['LoanOfficer'],
    from: ['Approved'],
    to: 'Disbursed',
    requiresConditionsCleared: true,
  },
})

function validateReason(reason) {
  return typeof reason === 'string' && reason.trim().length > 0
}

function planTransition(application, actor, action, reason = '', details = {}) {
  if (!application || !allowedStatuses.has(application.status)) {
    return { ok: false, status: 409, message: 'Invalid application state' }
  }

  const role = actor.role
  const ownsApplication = application.ownerId === actor.id
  const transition = transitionTable[action]

  if (!transition) return { ok: false, status: 409, message: 'Transition is not listed in the loan workflow' }
  if (!transition.roles.includes(role)) {
    return { ok: false, status: 403, message: 'The selected loan role cannot perform this action' }
  }
  if (transition.ownsApplication && !ownsApplication) {
    return { ok: false, status: 403, message: 'Applicants can only act on their own applications' }
  }
  if (!transition.from.includes(application.status)) {
    return { ok: false, status: 409, message: 'Application is not in a state that allows this action' }
  }
  if (transition.reasonRequired && !validateReason(reason)) {
    return { ok: false, status: 400, message: 'A reason is required for this action' }
  }
  const normalizedConditions = Array.isArray(details.conditions)
    ? details.conditions
        .filter((condition) => typeof condition === 'string')
        .map((condition) => condition.trim())
        .filter(Boolean)
    : []
  if (transition.requiresConditions && normalizedConditions.length === 0) {
    return { ok: false, status: 400, message: 'At least one approval condition is required' }
  }
  if (transition.requiresUnclaimed && application.claimedById) {
    return { ok: false, status: 409, message: 'Application has already been claimed' }
  }
  if (transition.requiresClaimedBy) {
    if (!application.claimedById) return { ok: false, status: 409, message: 'Application is not claimed' }
    if (application.claimedById !== actor.id) {
      return { ok: false, status: 403, message: 'Only the claiming LoanOfficer can release this application' }
    }
  }
  if (transition.requiresCompleteness) {
    const complete = application.completenessChecklist?.every((item) => !item.required || item.complete)
    if (!complete) return { ok: false, status: 409, message: 'The completeness checklist must be complete before underwriting' }
  }
  if (transition.requiresMonthlyDebts && !application.monthlyDebtsEnteredById) {
    return { ok: false, status: 409, message: 'A Loan Officer must record monthly debts before underwriting' }
  }
  if (transition.requiresReply && !validateReason(application.infoRequest?.reply)) {
    return { ok: false, status: 409, message: 'A reply is required before resubmitting' }
  }
  if (transition.makerChecker) {
    const conflictIds = [application.createdById, application.verifiedById, application.underwroteById].filter(Boolean)
    if (conflictIds.includes(actor.id)) return { ok: false, status: 403, message: 'The Approver cannot decide an application they created, verified, or underwrote' }
  }

  let approvalPlan = null
  if (transition.requiresApprovalLimit) {
    const limitMinor = actor.approvalLimitMinor
    const amountMinor = application.amountMinor
    const approvalRecords = Array.isArray(application.approvalRecords) ? application.approvalRecords : []
    if (!Number.isSafeInteger(limitMinor) || limitMinor < 0) {
      return { ok: false, status: 403, message: 'The Approver does not have a valid approval limit' }
    }
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
      return { ok: false, status: 409, message: 'The application amount is invalid' }
    }
    if (approvalRecords.some((record) => record.approverId === actor.id)) {
      return { ok: false, status: 403, message: 'The same Approver cannot provide a second approval' }
    }
    if (application.underwriting?.recommendation === 'Decline' && !validateReason(reason)) {
      return { ok: false, status: 400, message: 'An override reason is required when approving against the recommendation' }
    }
    if (amountMinor > limitMinor) {
      if (approvalRecords.length === 0) {
        approvalPlan = {
          to: 'PendingApproval',
          approvalRecord: {
            approverId: actor.id,
            approverName: actor.name,
            approvalLimitMinor: limitMinor,
          },
        }
      } else if (approvalRecords.length === 1) {
        return { ok: false, status: 403, message: 'The second Approver limit does not cover this application' }
      } else {
        return { ok: false, status: 409, message: 'The application already has the maximum number of approvals' }
      }
    } else {
      approvalPlan = {
        to: 'Approved',
        approvalRecord: {
          approverId: actor.id,
          approverName: actor.name,
          approvalLimitMinor: limitMinor,
        },
      }
    }
  }
  if (transition.requiresConditionId) {
    const condition = application.approvalConditions?.find((item) => item.id === details.conditionId)
    if (!condition) return { ok: false, status: 409, message: 'The approval condition was not found' }
    if (condition.cleared) return { ok: false, status: 409, message: 'The approval condition has already been cleared' }
  }
  if (transition.requiresConditionsCleared) {
    const conditions = Array.isArray(application.approvalConditions) ? application.approvalConditions : []
    if (conditions.some((condition) => !condition.cleared)) {
      return { ok: false, status: 409, message: 'All approval conditions must be cleared before disbursement' }
    }
  }

  const normalizedReason = typeof reason === 'string' ? reason.trim() : ''
  const plan = {
    ok: true,
    to: approvalPlan?.to || transition.to,
    reason: normalizedReason,
  }
  if (approvalPlan?.approvalRecord) plan.approvalRecord = approvalPlan.approvalRecord
  if (transition.recommendation) {
    plan.recommendation = transition.recommendation
    plan.conditions = normalizedConditions
  }
  if (action === 'requestInfo') plan.setInfoRequestRequest = normalizedReason
  if (action === 'replyInfo') plan.setInfoRequestReply = normalizedReason
  if (transition.setVerifiedById) plan.setVerifiedById = actor.id
  if (transition.setUnderwroteById) plan.setUnderwroteById = actor.id
  if (transition.setClaimedById) plan.setClaimedById = actor.id
  if (transition.clearClaimedById) plan.clearClaimedById = true
  if (transition.requiresConditionId) plan.clearConditionId = details.conditionId
  return plan
}

function calculateMonthlyPaymentMinor(principalMinor, termMonths, annualRateBps = ANNUAL_RATE_BPS) {
  if (!Number.isSafeInteger(principalMinor) || principalMinor <= 0) return null
  if (!Number.isSafeInteger(termMonths) || termMonths < TERM_MONTHS_MIN || termMonths > TERM_MONTHS_MAX) return null
  if (!Number.isSafeInteger(annualRateBps) || annualRateBps < 0) return null

  if (annualRateBps === 0) {
    return Math.round(principalMinor / termMonths)
  }

  const monthlyRate = (annualRateBps / 10000) / 12
  const growth = (1 + monthlyRate) ** termMonths
  const payment = principalMinor * monthlyRate * growth / (growth - 1)
  return Number.isSafeInteger(Math.round(payment)) ? Math.round(payment) : null
}

function calculateDtiBasisPoints(grossMinor, debtsMinor, paymentMinor) {
  if (!Number.isSafeInteger(grossMinor) || grossMinor <= 0) return null
  if (!Number.isSafeInteger(debtsMinor) || debtsMinor < 0) return null
  if (!Number.isSafeInteger(paymentMinor) || paymentMinor < 0) return null
  return Math.round(((debtsMinor + paymentMinor) * 10000) / grossMinor)
}

function validateLoanSettings(candidate, approverIds = []) {
  if (!candidate || typeof candidate !== 'object') {
    return { ok: false, error: 'Loan settings are required' }
  }

  const integerFields = [
    'annualRateBasisPoints',
    'dtiThresholdBasisPoints',
    'amountMinorMin',
    'amountMinorMax',
    'totalAvailableFundsMinor',
    'termMonthsMin',
    'termMonthsMax',
  ]
  if (integerFields.some((field) => !Number.isSafeInteger(candidate[field]) || candidate[field] < 0)) {
    return { ok: false, error: 'Loan settings must contain safe non-negative integer values' }
  }
  if (candidate.dtiThresholdBasisPoints > 10000) {
    return { ok: false, error: 'DTI threshold must be 100% or less' }
  }
  if (candidate.amountMinorMin < 1 || candidate.amountMinorMax < candidate.amountMinorMin) {
    return { ok: false, error: 'Amount limits are invalid' }
  }
  if (candidate.totalAvailableFundsMinor < 1) {
    return { ok: false, error: 'The available funding amount must be positive' }
  }
  if (candidate.termMonthsMin < 1
    || candidate.termMonthsMax < candidate.termMonthsMin
    || candidate.termMonthsMax > TERM_MONTHS_MAX) {
    return { ok: false, error: `Term limits must be between 1 and ${TERM_MONTHS_MAX} months` }
  }
  if (!candidate.approvalLimits || typeof candidate.approvalLimits !== 'object') {
    return { ok: false, error: 'Approval limits are required' }
  }
  for (const approverId of approverIds) {
    const limit = candidate.approvalLimits[approverId]
    if (!Number.isSafeInteger(limit) || limit < 0) {
      return { ok: false, error: `A valid approval limit is required for ${approverId}` }
    }
  }

  return {
    ok: true,
    settings: {
      annualRateBasisPoints: candidate.annualRateBasisPoints,
      dtiThresholdBasisPoints: candidate.dtiThresholdBasisPoints,
      amountMinorMin: candidate.amountMinorMin,
      amountMinorMax: candidate.amountMinorMax,
      totalAvailableFundsMinor: candidate.totalAvailableFundsMinor,
      termMonthsMin: candidate.termMonthsMin,
      termMonthsMax: candidate.termMonthsMax,
      approvalLimits: Object.fromEntries(
        approverIds.map((approverId) => [approverId, candidate.approvalLimits[approverId]])
      ),
    },
  }
}

function calculateLoanDashboard(applications, now = Date.now()) {
  const countByStatus = Object.fromEntries([...allowedStatuses].map((status) => [status, 0]))
  const averageMinutesByStatus = Object.fromEntries([...allowedStatuses].map((status) => [status, 0]))
  const statusAgeTotals = Object.fromEntries([...allowedStatuses].map((status) => [status, 0]))
  const statusAgeCounts = Object.fromEntries([...allowedStatuses].map((status) => [status, 0]))
  const overdueApplicationIds = []
  const openStatuses = new Set(['Draft', 'Submitted', 'UnderReview', 'InfoRequested', 'PendingApproval'])

  for (const application of applications) {
    const status = application.status
    if (!allowedStatuses.has(status)) continue
    countByStatus[status] += 1

    const enteredAt = Date.parse(application.statusEnteredAt)
    const ageMinutes = Number.isFinite(enteredAt)
      ? Math.max(0, Math.floor((now - enteredAt) / 60000))
      : 0
    statusAgeTotals[status] += ageMinutes
    statusAgeCounts[status] += 1

    const auditEntries = Array.isArray(application.audit)
      ? [...application.audit].sort((left, right) => Date.parse(left.at) - Date.parse(right.at))
      : []
    let statusStartAt = auditEntries.length > 0 ? Date.parse(auditEntries[0].at) : NaN
    for (const entry of auditEntries) {
      if (entry.from === entry.to) continue
      const transitionAt = Date.parse(entry.at)
      if (Number.isFinite(statusStartAt) && Number.isFinite(transitionAt)) {
        const durationMinutes = Math.max(0, Math.floor((transitionAt - statusStartAt) / 60000))
        if (allowedStatuses.has(entry.from)) {
          statusAgeTotals[entry.from] += durationMinutes
          statusAgeCounts[entry.from] += 1
        }
      }
      statusStartAt = transitionAt
    }

    if (openStatuses.has(status) && ageMinutes > OVERDUE_AFTER_MINUTES) {
      overdueApplicationIds.push(application._id)
    }
  }

  for (const status of allowedStatuses) {
    averageMinutesByStatus[status] = statusAgeCounts[status] === 0
      ? 0
      : Math.round(statusAgeTotals[status] / statusAgeCounts[status])
  }

  const approvedCount = countByStatus.Approved + countByStatus.Disbursed
  const decisionCount = approvedCount + countByStatus.Declined
  return {
    countByStatus,
    averageMinutesByStatus,
    overdueCount: overdueApplicationIds.length,
    overdueApplicationIds,
    approvalRate: decisionCount === 0 ? 0 : Math.round((approvedCount / decisionCount) * 1000) / 10,
  }
}

function calculateRiskAssessment(application, dtiThresholdBasisPoints = 4000) {
  const grossMinor = application.grossMonthlyIncomeMinor
  const debtsMinor = application.monthlyDebtsMinor
  const paymentMinor = application.newMonthlyPaymentMinor
  const amountMinor = application.amountMinor
  const dtiBasisPoints = calculateDtiBasisPoints(grossMinor, debtsMinor, paymentMinor)
  if (dtiBasisPoints === null || !Number.isSafeInteger(amountMinor) || amountMinor <= 0) return null

  const annualGrossMinor = grossMinor * 12
  if (!Number.isSafeInteger(annualGrossMinor) || annualGrossMinor <= 0) return null

  const loanToIncomeBasisPoints = Math.round((amountMinor * 10000) / annualGrossMinor)
  const flags = []
  if (dtiBasisPoints > dtiThresholdBasisPoints) {
    const thresholdPercent = dtiThresholdBasisPoints / 100
    flags.push({
      code: 'DTI_ABOVE_40',
      label: `Debt-to-income exceeds ${thresholdPercent}%`,
      rule: `(monthly debts + estimated payment) / gross monthly income > ${thresholdPercent}%`,
    })
  }

  if (loanToIncomeBasisPoints > 40000) {
    flags.push({
      code: 'LOAN_TO_INCOME_ABOVE_4X',
      label: 'Loan-to-income exceeds 4x annual income',
      rule: 'requested loan / (gross monthly income x 12) > 4.0x',
    })
  }

  return {
    dtiBasisPoints,
    dtiBreakdown: {
      grossMonthlyIncomeMinor: grossMinor,
      monthlyDebtsMinor: debtsMinor,
      newMonthlyPaymentMinor: paymentMinor,
      totalMonthlyObligationMinor: debtsMinor + paymentMinor,
    },
    loanToIncomeBasisPoints,
    flags,
  }
}

module.exports = {
  ANNUAL_RATE_BPS,
  TERM_MONTHS_MIN,
  TERM_MONTHS_MAX,
  DEFAULT_LOAN_SETTINGS,
  OVERDUE_AFTER_MINUTES,
  planTransition,
  validateLoanSettings,
  calculateLoanDashboard,
  calculateDtiBasisPoints,
  calculateMonthlyPaymentMinor,
  calculateRiskAssessment,
}
