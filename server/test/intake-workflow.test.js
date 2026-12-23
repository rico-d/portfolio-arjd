const test = require('node:test')
const assert = require('node:assert/strict')
const { planIntakeTransition } = require('../domain/intakeWorkflow')

const applicant = { id: 'applicant-1', name: 'Avery Applicant', role: 'Applicant' }
const officer = { id: 'officer-1', name: 'Morgan Officer', role: 'LoanOfficer' }
const underwriter = { id: 'underwriter-1', name: 'Uma Underwriter', role: 'Underwriter' }
const approver = { id: 'approver-1', name: 'Casey Approver', role: 'Approver' }

function intakeCase(status = 'Draft', overrides = {}) {
  return {
    status,
    ownerId: applicant.id,
    createdById: applicant.id,
    processedById: null,
    underwroteById: null,
    documentChecklist: [{ key: 'income', required: true, complete: true }],
    findings: [{ code: 'income-mismatch' }],
    infoRequest: { reply: 'Uploaded the requested item' },
    ...overrides,
  }
}

test('Applicant can save and submit only their own draft', () => {
  assert.equal(planIntakeTransition(intakeCase(), applicant, 'saveDraft').ok, true)
  assert.equal(planIntakeTransition(intakeCase(), applicant, 'submit').to, 'Submitted')
  assert.equal(planIntakeTransition(intakeCase('Draft', { ownerId: 'other' }), applicant, 'submit').status, 403)
})

test('Returned for Info requires a reply before resubmission', () => {
  const returned = intakeCase('ReturnedForInfo', {
    infoRequest: { reply: '' },
  })
  assert.equal(planIntakeTransition(returned, applicant, 'replyInfo', 'Requested item added').to, 'ReturnedForInfo')
  assert.equal(planIntakeTransition(returned, applicant, 'resubmit').status, 409)

  const replied = intakeCase('ReturnedForInfo', {
    infoRequest: { reply: 'Requested item added' },
  })
  assert.equal(planIntakeTransition(replied, applicant, 'resubmit').to, 'Submitted')
})

test('Loan Officer request-info and review transitions require valid state', () => {
  assert.equal(planIntakeTransition(intakeCase('Submitted'), officer, 'requestInfo', 'Need more detail', {
    requestedItems: ['Updated payslip'],
  }).to, 'ReturnedForInfo')

  assert.equal(planIntakeTransition(intakeCase('Submitted'), officer, 'verifyDocuments').to, 'InReview')
  assert.equal(planIntakeTransition(intakeCase('InReview'), officer, 'forwardToUnderwriting').to, 'Underwriting')
  assert.equal(planIntakeTransition(intakeCase('Draft'), officer, 'verifyDocuments').status, 409)
})

test('Underwriter resolves or overrides findings with a required reason', () => {
  assert.equal(planIntakeTransition(intakeCase('Underwriting'), underwriter, 'resolveFinding', 'Confirmed', {
    findingCode: 'income-mismatch',
  }).resolution, 'Resolved')
  assert.equal(planIntakeTransition(intakeCase('Underwriting'), underwriter, 'overrideFinding', '', {
    findingCode: 'income-mismatch',
  }).status, 400)
  assert.equal(planIntakeTransition(intakeCase('Underwriting'), underwriter, 'overrideFinding', 'Accepted exception', {
    findingCode: 'missing-finding',
  }).status, 404)
})

test('Underwriter recommendations require reasons and conditions where applicable', () => {
  assert.equal(planIntakeTransition(intakeCase('Underwriting'), underwriter, 'recommendApprove', 'Income verified').to, 'PendingApproval')
  assert.equal(planIntakeTransition(intakeCase('Underwriting'), underwriter, 'recommendDecline', '').status, 400)
  assert.equal(planIntakeTransition(intakeCase('Underwriting'), underwriter, 'recommendApproveWithConditions', 'Conditional', {
    conditions: ['Confirm employment'],
  }).recommendation, 'ApproveWithConditions')
  assert.equal(planIntakeTransition(intakeCase('Underwriting'), underwriter, 'recommendApproveWithConditions', 'Conditional', {
    conditions: [],
  }).status, 400)
})

test('Approver maker-checker prevents decisions by a creator, processor, or underwriter', () => {
  const conflict = intakeCase('PendingApproval', {
    createdById: approver.id,
  })
  assert.equal(planIntakeTransition(conflict, approver, 'approve', '', {
    signatureConfirmed: true,
  }).status, 403)

  const valid = intakeCase('PendingApproval', {
    createdById: 'other',
    processedById: 'officer',
    underwroteById: 'underwriter',
  })
  assert.equal(planIntakeTransition(valid, approver, 'approve', '', {
    signatureConfirmed: true,
  }).to, 'Approved')
})

test('Approver decisions require e-signature confirmation and rejection reason', () => {
  const valid = intakeCase('PendingApproval', {
    createdById: 'other',
  })
  assert.equal(planIntakeTransition(valid, approver, 'approve', '', {
    signatureConfirmed: false,
  }).status, 400)
  assert.equal(planIntakeTransition(valid, approver, 'reject', '', {
    signatureConfirmed: true,
  }).status, 400)
  assert.equal(planIntakeTransition(valid, approver, 'reject', 'Policy exception', {
    signatureConfirmed: true,
  }).to, 'Rejected')
})
