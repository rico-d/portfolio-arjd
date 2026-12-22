const test = require('node:test')
const assert = require('node:assert/strict')
const { planTransition, calculateDtiBasisPoints } = require('../domain/loanWorkflow')

const applicant = { id: 'applicant-1', name: 'Avery Applicant', role: 'Applicant' }
const officer = { id: 'officer-1', name: 'Morgan Officer', role: 'LoanOfficer' }
const underwriter = { id: 'underwriter-1', name: 'Uma Underwriter', role: 'Underwriter' }
const approver = { id: 'approver-1', name: 'Casey Approver', role: 'Approver' }
const admin = { id: 'admin-1', name: 'Robin Admin', role: 'Admin' }

function application(overrides = {}) {
  return {
    ownerId: applicant.id,
    status: 'Draft',
    createdById: applicant.id,
    verifiedById: null,
    underwroteById: null,
    ...overrides,
  }
}

test('Applicant can submit and withdraw owned applications', () => {
  assert.equal(planTransition(application(), applicant, 'submit').to, 'Submitted')
  assert.equal(planTransition(application({ status: 'Submitted' }), applicant, 'withdraw').to, 'Withdrawn')
})

test('Applicant cannot submit another owners application or an invalid state', () => {
  const notOwned = planTransition(application({ ownerId: 'applicant-2' }), applicant, 'submit')
  assert.equal(notOwned.status, 403)

  const invalid = planTransition(application({ status: 'Approved' }), applicant, 'submit')
  assert.equal(invalid.status, 409)
})

test('LoanOfficer can verify, return and disburse in listed states', () => {
  assert.equal(planTransition(application({ status: 'Submitted' }), officer, 'verifyDocuments').to, 'UnderReview')
  assert.equal(planTransition(application({ status: 'UnderReview' }), officer, 'return', 'Needs correction').to, 'Draft')
  assert.equal(planTransition(application({ status: 'Approved' }), officer, 'disburse').to, 'Disbursed')
})

test('Underwriter can return and recommend approval or decline', () => {
  assert.equal(planTransition(application({ status: 'UnderReview' }), underwriter, 'return', 'Update documents').to, 'Draft')
  assert.equal(planTransition(application({ status: 'UnderReview' }), underwriter, 'recommendApprove').to, 'PendingApproval')
  assert.equal(planTransition(application({ status: 'UnderReview' }), underwriter, 'recommendDecline').to, 'PendingApproval')
})

test('Approver can approve or decline PendingApproval only when separated', () => {
  const pending = application({ status: 'PendingApproval', createdById: applicant.id, verifiedById: officer.id, underwroteById: underwriter.id })
  assert.equal(planTransition(pending, approver, 'approve').to, 'Approved')
  assert.equal(planTransition(pending, approver, 'decline', 'Insufficient capacity').to, 'Declined')

  const conflict = planTransition(application({ status: 'PendingApproval', underwroteById: approver.id }), approver, 'approve')
  assert.equal(conflict.status, 403)

  const missingReason = planTransition(pending, approver, 'decline', '')
  assert.equal(missingReason.status, 400)
})

test('Forbidden roles and unlisted transitions are rejected', () => {
  assert.equal(planTransition(application({ status: 'Submitted' }), underwriter, 'verifyDocuments').status, 403)
  assert.equal(planTransition(application({ status: 'Draft' }), approver, 'approve').status, 409)
  assert.equal(planTransition(application({ status: 'Draft' }), admin, 'submit').status, 403)
})

test('DTI flag is above 40 percent only, without auto-decline', () => {
  assert.equal(calculateDtiBasisPoints(100000, 30000, 9000), 3900)
  assert.equal(calculateDtiBasisPoints(100000, 30000, 10000), 4000)
  assert.equal(calculateDtiBasisPoints(100000, 30000, 10010), 4001)
})
