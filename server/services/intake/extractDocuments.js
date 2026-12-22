const fs = require('fs')
const path = require('path')

const today = () => new Date().toISOString().slice(0, 10)

const sampleSets = Object.freeze([
  { id: 'clean', name: 'Clean sample', description: 'A consistent fictional payslip and bank statement.', fixtureUrl: '/document-intake-test-data/clean.pdf' },
  { id: 'income-mismatch', name: 'Income mismatch sample', description: 'A fictional payslip with lower gross income.', fixtureUrl: '/document-intake-test-data/income-mismatch.pdf' },
  { id: 'name-mismatch', name: 'Name mismatch sample', description: 'A fictional document package with a different employee name.', fixtureUrl: '/document-intake-test-data/name-mismatch.pdf' },
])

function field(value, confidence, sourceDoc, evidence) {
  return { value, originalValue: value, confidence, sourceDoc, evidence }
}

function inferSampleId(originalName = '') {
  const name = originalName.toLowerCase()
  if (name.includes('income-mismatch')) return 'income-mismatch'
  if (name.includes('name-mismatch')) return 'name-mismatch'
  return 'clean'
}

function buildMockExtraction(application, sampleId) {
  const periodStart = new Date()
  periodStart.setDate(1)
  periodStart.setHours(0, 0, 0, 0)
  const periodEnd = new Date(periodStart)
  periodEnd.setMonth(periodEnd.getMonth() + 1)
  periodEnd.setDate(0)
  const period = `${periodStart.toISOString().slice(0, 10)} to ${periodEnd.toISOString().slice(0, 10)}`

  const statementStart = new Date(periodStart)
  statementStart.setMonth(statementStart.getMonth() - 1)
  statementStart.setDate(1)
  const statementEnd = new Date(statementStart)
  statementEnd.setMonth(statementEnd.getMonth() + 1)
  statementEnd.setDate(0)
  const statementPeriod = `${statementStart.toISOString().slice(0, 10)} to ${statementEnd.toISOString().slice(0, 10)}`

  const name = sampleId === 'name-mismatch' ? 'Avery Different' : application.fullName
  const grossPay = sampleId === 'income-mismatch'
    ? Math.round(application.declaredMonthlyIncome * 0.75)
    : application.declaredMonthlyIncome

  return {
    employeeName: field(name, 0.98, 'payslip', 'Employee: ' + name),
    employer: field(application.employer, 0.97, 'payslip', 'Employer: ' + application.employer),
    payPeriod: field(period, 0.99, 'payslip', 'Pay period: ' + period),
    grossPay: field(grossPay, 0.96, 'payslip', 'Gross pay: ' + grossPay),
    netPay: field(Math.round(grossPay * 0.78), 0.95, 'payslip', 'Net pay: ' + Math.round(grossPay * 0.78)),
    payFrequency: field('monthly', 0.94, 'payslip', 'Frequency: Monthly'),
    accountHolderName: field(name, 0.93, 'bank_statement', 'Account holder: ' + name),
    statementPeriod: field(statementPeriod, 0.99, 'bank_statement', 'Statement period: ' + statementPeriod),
    salaryDeposits: field(Math.round(grossPay * 0.78), 0.92, 'bank_statement', 'Average salary deposits'),
    recurringDebtPayments: field(application.declaredMonthlyDebtPayments, 0.91, 'bank_statement', 'Detected recurring payments'),
  }
}

async function extractDocuments({ application, sampleId }) {
  if (!application || typeof application !== 'object') throw new Error('Application data is required')
  if (!sampleSets.some((item) => item.id === sampleId)) throw new Error('Unknown sample set')
  return buildMockExtraction(application, sampleId)
}

module.exports = { extractDocuments, sampleSets, inferSampleId, today, buildMockExtraction }
