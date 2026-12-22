const allowedStatuses = new Set([
  'Draft', 'Submitted', 'UnderReview', 'PendingApproval',
  'Approved', 'Declined', 'Disbursed', 'Withdrawn',
])

function validateReason(reason) {
  return typeof reason === 'string' && reason.trim().length > 0
}

function planTransition(application, actor, action, reason = '') {
  if (!application || !allowedStatuses.has(application.status)) {
    return { ok: false, status: 409, message: 'Invalid application state' }
  }

  const role = actor.role
  const ownsApplication = application.ownerId === actor.id

  if (action === 'submit') {
    if (role !== 'Applicant') return { ok: false, status: 403, message: 'Only an Applicant can submit applications' }
    if (!ownsApplication) return { ok: false, status: 403, message: 'Applicants can only submit their own applications' }
    if (application.status !== 'Draft') return { ok: false, status: 409, message: 'Only Draft applications can be submitted' }
    return { ok: true, to: 'Submitted' }
  }

  if (action === 'withdraw') {
    if (role !== 'Applicant') return { ok: false, status: 403, message: 'Only an Applicant can withdraw applications' }
    if (!ownsApplication) return { ok: false, status: 403, message: 'Applicants can only withdraw their own applications' }
    if (!['Draft', 'Submitted'].includes(application.status)) return { ok: false, status: 409, message: 'Application cannot be withdrawn from its current state' }
    return { ok: true, to: 'Withdrawn' }
  }

  if (action === 'verifyDocuments') {
    if (role !== 'LoanOfficer') return { ok: false, status: 403, message: 'Only a LoanOfficer can verify documents' }
    if (application.status !== 'Submitted') return { ok: false, status: 409, message: 'Documents can only be verified for Submitted applications' }
    return { ok: true, to: 'UnderReview', setVerifiedById: actor.id }
  }

  if (action === 'return') {
    if (!['LoanOfficer', 'Underwriter'].includes(role)) return { ok: false, status: 403, message: 'Only a LoanOfficer or Underwriter can return applications' }
    if (!['Submitted', 'UnderReview'].includes(application.status)) return { ok: false, status: 409, message: 'Application cannot be returned from its current state' }
    if (!validateReason(reason)) return { ok: false, status: 400, message: 'A return reason is required' }
    return { ok: true, to: 'Draft', reason: reason.trim() }
  }

  if (action === 'recommendApprove' || action === 'recommendDecline') {
    if (role !== 'Underwriter') return { ok: false, status: 403, message: 'Only an Underwriter can make recommendations' }
    if (application.status !== 'UnderReview') return { ok: false, status: 409, message: 'Only UnderReview applications can receive recommendations' }
    return { ok: true, to: 'PendingApproval', setUnderwroteById: actor.id }
  }

  if (action === 'approve' || action === 'decline') {
    if (role !== 'Approver') return { ok: false, status: 403, message: 'Only an Approver can decide on applications' }
    if (application.status !== 'PendingApproval') return { ok: false, status: 409, message: 'Only PendingApproval applications can be decided' }

    const conflictIds = [application.createdById, application.verifiedById, application.underwroteById].filter(Boolean)
    if (conflictIds.includes(actor.id)) return { ok: false, status: 403, message: 'The Approver cannot decide an application they created, verified, or underwrote' }

    if (action === 'decline' && !validateReason(reason)) return { ok: false, status: 400, message: 'A decline reason is required' }

    return { ok: true, to: action === 'approve' ? 'Approved' : 'Declined', reason: reason.trim() }
  }

  if (action === 'disburse') {
    if (role !== 'LoanOfficer') return { ok: false, status: 403, message: 'Only a LoanOfficer can simulate disbursement' }
    if (application.status !== 'Approved') return { ok: false, status: 409, message: 'Only Approved applications can be disbursed' }
    return { ok: true, to: 'Disbursed' }
  }

  return { ok: false, status: 409, message: 'Transition is not listed in the loan workflow' }
}

function calculateDtiBasisPoints(grossMinor, debtsMinor, paymentMinor) {
  if (!Number.isSafeInteger(grossMinor) || grossMinor <= 0) return null
  if (!Number.isSafeInteger(debtsMinor) || debtsMinor < 0) return null
  if (!Number.isSafeInteger(paymentMinor) || paymentMinor < 0) return null
  return Math.round(((debtsMinor + paymentMinor) * 10000) / grossMinor)
}

module.exports = { planTransition, calculateDtiBasisPoints }
