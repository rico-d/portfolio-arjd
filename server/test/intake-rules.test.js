const test = require('node:test')
const assert = require('node:assert/strict')
const { buildMockExtraction } = require('../services/intake/extractDocuments')
const { evaluateIntake } = require('../services/intake/rules')

const application = {
  fullName: 'Avery Applicant',
  employer: 'Northstar Labs',
  declaredMonthlyIncome: 8000,
  declaredMonthlyDebtPayments: 900,
  requestedAmount: 25000,
  termMonths: 36,
}

function extractedFor(sampleId = 'clean') {
  return buildMockExtraction(application, sampleId)
}

test('clean extraction produces a clear summary', () => {
  const result = evaluateIntake({ application, extracted: extractedFor() })

  assert.equal(result.summary.status, 'Clear')
  assert.equal(result.summary.findingCount, 0)
  assert.equal(result.comparisons.every((item) => item.status === 'match'), true)
})

test('name and employer comparisons normalize case and spacing', () => {
  const extracted = extractedFor()
  extracted.employeeName.value = '  AVERY   APPLICANT '
  extracted.employer.value = ' northstar   labs '

  const result = evaluateIntake({ application, extracted })

  assert.equal(result.findings.some((finding) => finding.code === 'name-mismatch'), false)
  assert.equal(result.findings.some((finding) => finding.code === 'employer-mismatch'), false)
})

test('name and employer mismatches produce review findings', () => {
  const extracted = extractedFor()
  extracted.employeeName.value = 'Avery Different'
  extracted.employer.value = 'Different Employer'

  const result = evaluateIntake({ application, extracted })

  assert.deepEqual(
    result.findings.filter((finding) => ['name-mismatch', 'employer-mismatch'].includes(finding.code)).map((finding) => finding.code),
    ['name-mismatch', 'employer-mismatch'],
  )
  assert.equal(result.summary.status, 'Needs review')
})

test('income mismatch is allowed at exactly 5% and flagged above it', () => {
  const exactlyThreshold = extractedFor()
  exactlyThreshold.grossPay.value = 8400
  assert.equal(evaluateIntake({ application, extracted: exactlyThreshold }).findings.some((finding) => finding.code === 'income-mismatch'), false)

  const aboveThreshold = extractedFor()
  aboveThreshold.grossPay.value = 8400.01
  assert.equal(evaluateIntake({ application, extracted: aboveThreshold }).findings.some((finding) => finding.code === 'income-mismatch'), true)
})

test('gross pay is normalized to monthly for the extracted pay frequency', () => {
  const extracted = extractedFor()
  extracted.grossPay.value = 4000
  extracted.payFrequency.value = 'biweekly'

  const result = evaluateIntake({ application, extracted })

  assert.equal(result.comparisons.find((item) => item.field === 'income').extracted, 4000 * (26 / 12))
  assert.equal(result.findings.some((finding) => finding.code === 'income-mismatch'), true)
})

test('future and stale pay periods produce findings', () => {
  const future = extractedFor()
  future.payPeriod.value = '2026-02-01 to 2026-02-28'
  assert.equal(evaluateIntake({ application, extracted: future, today: new Date('2026-01-01') }).findings.some((finding) => finding.code === 'pay-period-future'), true)

  const stale = extractedFor()
  stale.payPeriod.value = '2025-01-01 to 2025-01-31'
  assert.equal(evaluateIntake({ application, extracted: stale, today: new Date('2026-01-01') }).findings.some((finding) => finding.code === 'pay-period-stale'), true)
})

test('pay period exactly 60 days old is not stale', () => {
  const extracted = extractedFor()
  extracted.payPeriod.value = '2025-11-02 to 2025-11-02'

  const result = evaluateIntake({
    application,
    extracted,
    today: new Date('2026-01-01'),
  })

  assert.equal(result.findings.some((finding) => finding.code === 'pay-period-stale'), false)
})

test('net pay greater than gross pay blocks the result', () => {
  const extracted = extractedFor()
  extracted.netPay.value = extracted.grossPay.value + 1

  const result = evaluateIntake({ application, extracted })

  assert.equal(result.findings.some((finding) => finding.code === 'net-greater-than-gross'), true)
  assert.equal(result.summary.status, 'Blocked')
})

test('confidence below 90% produces a finding and 90% is allowed', () => {
  const below = extractedFor()
  below.grossPay.confidence = 0.899
  assert.equal(evaluateIntake({ application, extracted: below }).findings.some((finding) => finding.code === 'low-confidence'), true)

  const exact = extractedFor()
  exact.grossPay.confidence = 0.9
  assert.equal(evaluateIntake({ application, extracted: exact }).findings.some((finding) => finding.code === 'low-confidence'), false)
})

test('DTI over 40% includes the amortized new loan payment', () => {
  const atThresholdApplication = {
    ...application,
    requestedAmount: 82800,
  }
  const atThreshold = evaluateIntake({
    application: atThresholdApplication,
    extracted: extractedFor(),
    config: { annualInterestRate: 0 },
  })
  assert.equal(atThreshold.findings.some((finding) => finding.code === 'dti-over-limit'), false)

  const aboveThresholdApplication = {
    ...application,
    requestedAmount: 82800.01,
  }
  const aboveThreshold = evaluateIntake({
    application: aboveThresholdApplication,
    extracted: extractedFor(),
    config: { annualInterestRate: 0 },
  })
  assert.equal(aboveThreshold.findings.some((finding) => finding.code === 'dti-over-limit'), true)
})

test('missing extracted fields are reported and block the result', () => {
  const extracted = extractedFor()
  extracted.grossPay.value = null

  const result = evaluateIntake({ application, extracted })

  assert.equal(result.findings.some((finding) => finding.code === 'missing-field' && finding.field === 'grossPay'), true)
  assert.equal(result.comparisons.find((item) => item.field === 'income').status, 'missing')
  assert.equal(result.summary.status, 'Blocked')
})
