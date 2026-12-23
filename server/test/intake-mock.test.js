const test = require('node:test')
const assert = require('node:assert/strict')
const { extractDocuments, sampleSets, inferSampleId } = require('../services/intake/extractDocuments')

const application = {
  fullName: 'Avery Applicant',
  employer: 'Northstar Labs',
  declaredMonthlyIncome: 8000,
  declaredMonthlyDebtPayments: 900,
  requestedAmount: 25000,
  termMonths: 36,
}

test('mock extraction exposes the three built-in sample sets', () => {
  assert.deepEqual(sampleSets.map((sample) => sample.id), ['clean', 'income-mismatch', 'name-mismatch'])
})

test('clean mock extraction preserves application values', async () => {
  const extracted = await extractDocuments({ application, sampleId: 'clean' })
  assert.equal(extracted.employeeName.value, 'Avery Applicant')
  assert.equal(extracted.employer.value, 'Northstar Labs')
  assert.equal(extracted.grossPay.value, 8000)
})

test('income mismatch mock extraction returns a lower gross pay', async () => {
  const extracted = await extractDocuments({ application, sampleId: 'income-mismatch' })
  assert.equal(extracted.grossPay.value, 6000)
})

test('name mismatch mock extraction returns a differing employee name', async () => {
  const extracted = await extractDocuments({ application, sampleId: 'name-mismatch' })
  assert.equal(extracted.employeeName.value, 'Avery Different')
})

test('unknown mock sample is rejected', async () => {
  await assert.rejects(
    extractDocuments({ application, sampleId: 'unknown' }),
    /Unknown sample set/,
  )
})

test('report PDFs cannot be selected as analysis input', () => {
  assert.throws(
    () => inferSampleId('intake-report-case-123-v2.pdf'),
    /Reports cannot be used as analysis input/,
  )
})
