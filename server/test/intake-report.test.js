const test = require('node:test')
const assert = require('node:assert/strict')
const { buildMockExtraction } = require('../services/intake/extractDocuments')
const { evaluateIntake } = require('../services/intake/rules')
const {
  buildReportData,
  createIntakeReport,
  nextReportVersion,
  reportName,
} = require('../services/intake/report')

const application = {
  fullName: 'Avery Applicant',
  employer: 'Northstar Labs',
  declaredMonthlyIncome: 8000,
  declaredMonthlyDebtPayments: 900,
  requestedAmount: 25000,
  termMonths: 36,
}

const actor = {
  id: '000000000000000000000002',
  name: 'Morgan Officer',
  role: 'LoanOfficer',
}

function makeIntakeCase() {
  const extracted = buildMockExtraction(application, 'clean')
  const evaluation = evaluateIntake({ application, extracted })
  return {
    publicId: 'case-123',
    application,
    extracted,
    summary: evaluation.summary,
    findings: evaluation.findings,
    comparisons: evaluation.comparisons,
    ruleVersion: evaluation.ruleVersion,
    sourceFileName: 'clean.pdf',
    audit: [],
  }
}

test('report data is built from the saved intake case', () => {
  const data = buildReportData({
    intakeCase: makeIntakeCase(),
    actor,
    generatedAt: new Date('2026-01-01T12:00:00Z'),
  })

  assert.equal(data.applicationId, 'case-123')
  assert.equal(data.applicantDetails.fullName, 'Avery Applicant')
  assert.equal(data.status, 'Clear')
  assert.equal(data.sourceFileName, 'clean.pdf')
  assert.equal(data.generatedBy, 'Morgan Officer (LoanOfficer)')
  assert.equal(data.generatedAt, '2026-01-01T12:00:00.000Z')
  assert.equal(data.ruleVersion, 'intake-v2-phase1-v1')
  assert.equal(data.disclaimer, 'Sample data, not a credit decision')
})

test('report PDF is generated on the server and contains a PDF header', async () => {
  const buffer = await createIntakeReport({
    intakeCase: makeIntakeCase(),
    actor,
    generatedAt: new Date('2026-01-01T12:00:00Z'),
  })

  assert.equal(buffer.subarray(0, 4).toString('ascii'), '%PDF')
  assert.ok(buffer.length > 100)
})

test('report versioning always creates a new version', () => {
  assert.equal(nextReportVersion([]), 1)
  assert.equal(nextReportVersion([1, 2, 4]), 5)
  assert.equal(reportName('12345678abcd', 1), 'intake-report-12345678-v1.pdf')
  assert.equal(reportName('12345678abcd', 0), 'intake-report-12345678.pdf')
})
