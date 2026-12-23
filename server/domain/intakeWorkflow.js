const INTAKE_STATUSES = Object.freeze([
  'Draft',
  'Submitted',
  'InReview',
  'Underwriting',
  'PendingApproval',
  'Approved',
  'Rejected',
  'ReturnedForInfo',
])

const transitionTable = Object.freeze({
  saveDraft: {
    roles: ['Applicant'],
    from: ['Draft'],
    to: 'same',
    ownsApplication: true,
  },
  submit: {
    roles: ['Applicant'],
    from: ['Draft'],
    to: 'Submitted',
    ownsApplication: true,
  },
  requestInfo: {
    roles: ['LoanOfficer'],
    from: ['Submitted', 'InReview'],
    to: 'ReturnedForInfo',
    reasonRequired: true,
    requiresRequestedItems: true,
  },
  replyInfo: {
    roles: ['Applicant'],
    from: ['ReturnedForInfo'],
    to: 'ReturnedForInfo',
    ownsApplication: true,
    reasonRequired: true,
  },
  resubmit: {
    roles: ['Applicant'],
    from: ['ReturnedForInfo'],
    to: 'Submitted',
    ownsApplication: true,
    requiresReply: true,
  },
  claim: {
    roles: ['LoanOfficer'],
    from: ['Submitted', 'InReview'],
    to: 'same',
    requiresUnclaimed: true,
    setProcessedById: true,
  },
  release: {
    roles: ['LoanOfficer'],
    from: ['Submitted', 'InReview'],
    to: 'same',
    requiresClaimedBy: true,
    clearProcessedById: true,
  },
  verifyDocuments: {
    roles: ['LoanOfficer'],
    from: ['Submitted'],
    to: 'InReview',
    setProcessedById: true,
    requiresCompleteness: true,
  },
  forwardToUnderwriting: {
    roles: ['LoanOfficer'],
    from: ['InReview'],
    to: 'Underwriting',
    setProcessedById: true,
  },
  resolveFinding: {
    roles: ['Underwriter'],
    from: ['Underwriting'],
    to: 'same',
    reasonRequired: true,
    requiresFindingCode: true,
    resolution: 'Resolved',
  },
  overrideFinding: {
    roles: ['Underwriter'],
    from: ['Underwriting'],
    to: 'same',
    reasonRequired: true,
    requiresFindingCode: true,
    resolution: 'Overridden',
  },
  recommendApprove: {
    roles: ['Underwriter'],
    from: ['Underwriting'],
    to: 'PendingApproval',
    setUnderwroteById: true,
    reasonRequired: true,
    recommendation: 'Approve',
  },
  recommendDecline: {
    roles: ['Underwriter'],
    from: ['Underwriting'],
    to: 'PendingApproval',
    setUnderwroteById: true,
    reasonRequired: true,
    recommendation: 'Decline',
  },
  recommendApproveWithConditions: {
    roles: ['Underwriter'],
    from: ['Underwriting'],
    to: 'PendingApproval',
    setUnderwroteById: true,
    reasonRequired: true,
    requiresConditions: true,
    recommendation: 'ApproveWithConditions',
  },
  approve: {
    roles: ['Approver'],
    from: ['PendingApproval'],
    to: 'Approved',
    makerChecker: true,
    requiresSignature: true,
  },
  reject: {
    roles: ['Approver'],
    from: ['PendingApproval'],
    to: 'Rejected',
    makerChecker: true,
    reasonRequired: true,
    requiresSignature: true,
  },
  sendBackToUnderwriter: {
    roles: ['Approver'],
    from: ['PendingApproval'],
    to: 'Underwriting',
    reasonRequired: true,
  },
})

function validateReason(reason) {
  return typeof reason === 'string' && reason.trim().length > 0
}

function planIntakeTransition(intakeCase, actor, action, reason = '', details = {}) {
  if (!intakeCase || !INTAKE_STATUSES.includes(intakeCase.status)) {
    return { ok: false, status: 409, message: 'Invalid intake workflow state' }
  }

  const transition = transitionTable[action]
  if (!transition) {
    return { ok: false, status: 409, message: 'Transition is not listed in the intake workflow' }
  }
  if (!transition.roles.includes(actor.role)) {
    return { ok: false, status: 403, message: 'The selected role cannot perform this action' }
  }
  if (transition.ownsApplication && intakeCase.ownerId !== actor.id) {
    return { ok: false, status: 403, message: 'Applicants can only act on their own applications' }
  }
  if (!transition.from.includes(intakeCase.status)) {
    return { ok: false, status: 409, message: 'Application is not in a state that allows this action' }
  }
  if (transition.reasonRequired && !validateReason(reason)) {
    return { ok: false, status: 400, message: 'A reason is required for this action' }
  }
  if (transition.requiresRequestedItems) {
    const items = Array.isArray(details.requestedItems)
      ? details.requestedItems.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
      : []
    if (items.length === 0) {
      return { ok: false, status: 400, message: 'At least one requested item is required' }
    }
  }
  if (transition.requiresReply && !validateReason(intakeCase.infoRequest?.reply)) {
    return { ok: false, status: 409, message: 'A reply is required before resubmitting' }
  }
  if (transition.requiresUnclaimed && intakeCase.processedById) {
    return { ok: false, status: 409, message: 'Application has already been claimed' }
  }
  if (transition.requiresClaimedBy) {
    if (!intakeCase.processedById) {
      return { ok: false, status: 409, message: 'Application is not claimed' }
    }
    if (intakeCase.processedById !== actor.id) {
      return { ok: false, status: 403, message: 'Only the claiming Loan Officer can release this application' }
    }
  }
  if (transition.requiresCompleteness) {
    const complete = intakeCase.documentChecklist?.every((item) => !item.required || item.complete)
    if (!complete) {
      return { ok: false, status: 409, message: 'The document checklist must be complete before review' }
    }
  }
  if (transition.requiresFindingCode) {
    const finding = intakeCase.findings?.find((item) => item.code === details.findingCode)
    if (!finding) {
      return { ok: false, status: 404, message: 'Finding not found' }
    }
  }
  if (transition.requiresConditions) {
    const conditions = Array.isArray(details.conditions)
      ? details.conditions.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
      : []
    if (conditions.length === 0) {
      return { ok: false, status: 400, message: 'At least one approval condition is required' }
    }
  }
  if (transition.requiresSignature && details.signatureConfirmed !== true) {
    return { ok: false, status: 400, message: 'E-signature confirmation is required' }
  }
  if (transition.makerChecker) {
    const conflictIds = [intakeCase.createdById, intakeCase.processedById, intakeCase.underwroteById].filter(Boolean)
    if (conflictIds.includes(actor.id)) {
      return { ok: false, status: 403, message: 'The Approver cannot decide an application they created, processed, or underwrote' }
    }
  }

  const normalizedReason = reason.trim()
  const plan = {
    ok: true,
    to: transition.to === 'same' ? intakeCase.status : transition.to,
    reason: normalizedReason,
  }

  if (transition.setProcessedById) plan.setProcessedById = actor.id
  if (transition.clearProcessedById) plan.clearProcessedById = true
  if (transition.setUnderwroteById) plan.setUnderwroteById = actor.id
  if (transition.resolution) plan.resolution = transition.resolution
  if (transition.recommendation) {
    plan.recommendation = transition.recommendation
    plan.conditions = Array.isArray(details.conditions)
      ? details.conditions.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
      : []
  }
  if (transition.requiresRequestedItems) {
    plan.requestedItems = details.requestedItems
      .filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
  }
  if (action === 'replyInfo') plan.reply = normalizedReason
  if (action === 'approve' || action === 'reject') {
    plan.approvalRecord = {
      approverId: actor.id,
      approverName: actor.name,
      decision: action === 'approve' ? 'Approved' : 'Rejected',
      comment: normalizedReason,
      signatureConfirmed: true,
    }
  }

  return plan
}

module.exports = {
  INTAKE_STATUSES,
  planIntakeTransition,
}
