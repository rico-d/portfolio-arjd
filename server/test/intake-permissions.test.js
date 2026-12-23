const test = require('node:test')
const assert = require('node:assert/strict')
const { resolveIntakeActor, resolveIntakeAnalyzer } = require('../services/intake/permissions')

function request(userId) {
  return {
    header(name) {
      return name === 'x-loan-user-id' ? userId : undefined
    },
  }
}

test('document analysis requires a demo user', () => {
  const result = resolveIntakeActor(request())
  assert.equal(result.ok, false)
  assert.equal(result.status, 401)
})

test('document analysis rejects an unknown demo user', () => {
  const result = resolveIntakeActor(request('unknown'))
  assert.equal(result.ok, false)
  assert.equal(result.status, 401)
})

test('Applicant, Underwriter, and Approver cannot analyze documents', () => {
  for (const userId of [
    '000000000000000000000001',
    '000000000000000000000003',
    '000000000000000000000004',
    '000000000000000000000005',
  ]) {
    const result = resolveIntakeAnalyzer(request(userId))
    assert.equal(result.ok, false)
    assert.equal(result.status, 403)
  }
})

test('Loan Officer and Admin can analyze documents', () => {
  for (const userId of [
    '000000000000000000000002',
    '000000000000000000000006',
  ]) {
    const result = resolveIntakeAnalyzer(request(userId))
    assert.equal(result.ok, true)
  }
})

test('all existing demo roles can resolve for workflow actions', () => {
  for (const userId of [
    '000000000000000000000001',
    '000000000000000000000002',
    '000000000000000000000003',
    '000000000000000000000004',
    '000000000000000000000005',
    '000000000000000000000006',
  ]) {
    assert.equal(resolveIntakeActor(request(userId)).ok, true)
  }
})
