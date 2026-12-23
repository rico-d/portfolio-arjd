const fs = require('fs')
const path = require('path')

const today = () => new Date().toISOString().slice(0, 10)

const sampleSets = Object.freeze([
  { id: 'clean', name: 'Clean sample', description: 'A consistent fictional payslip and bank statement.', fixtureUrl: '/document-intake-test-data/clean.pdf' },
  { id: 'income-mismatch', name: 'Income mismatch sample', description: 'A fictional payslip with lower gross income.', fixtureUrl: '/document-intake-test-data/income-mismatch.pdf' },
  { id: 'name-mismatch', name: 'Name mismatch sample', description: 'A fictional document package with a different employee name.', fixtureUrl: '/document-intake-test-data/name-mismatch.pdf' },
])

function field(value, confidence, sourceDoc, evidence, sourceFileName = '', sourcePage = 1) {
  return {
    value,
    originalValue: value,
    confidence,
    sourceDoc,
    evidence,
    sourceFileName,
    sourcePage,
    sourceSearchText: evidence,
  }
}

function inferSampleId(originalName = '') {
  const name = originalName.toLowerCase()
  if (name.includes('intake-report')) throw new Error('Reports cannot be used as analysis input')
  if (name.includes('income-mismatch')) return 'income-mismatch'
  if (name.includes('name-mismatch')) return 'name-mismatch'
  return 'clean'
}

function buildMockExtraction(application, sampleId, sourceFileName = '', sourceDocOverride = '') {
  const periodStart = new Date()
  periodStart.setDate(1)
  periodStart.setHours(0, 0, 0, 0)
  periodStart.setMonth(periodStart.getMonth() - 1)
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

  const sourceDoc = (fieldName) => sourceDocOverride || (['accountHolderName', 'statementPeriod', 'salaryDeposits', 'recurringDebtPayments'].includes(fieldName)
    ? 'bank_statement'
    : 'payslip')

  return {
    employeeName: field(name, 0.98, sourceDoc('employeeName'), 'Employee: ' + name, sourceFileName),
    employer: field(application.employer, 0.97, sourceDoc('employer'), 'Employer: ' + application.employer, sourceFileName),
    payPeriod: field(period, 0.99, sourceDoc('payPeriod'), 'Pay period: ' + period, sourceFileName),
    grossPay: field(grossPay, 0.96, sourceDoc('grossPay'), 'Gross pay: ' + grossPay, sourceFileName),
    netPay: field(Math.round(grossPay * 0.78), 0.95, sourceDoc('netPay'), 'Net pay: ' + Math.round(grossPay * 0.78), sourceFileName),
    payFrequency: field('monthly', 0.94, sourceDoc('payFrequency'), 'Frequency: Monthly', sourceFileName),
    accountHolderName: field(name, 0.93, sourceDoc('accountHolderName'), 'Account holder: ' + name, sourceFileName),
    statementPeriod: field(statementPeriod, 0.99, sourceDoc('statementPeriod'), 'Statement period: ' + statementPeriod, sourceFileName),
    salaryDeposits: field(Math.round(grossPay * 0.78), 0.92, sourceDoc('salaryDeposits'), 'Average salary deposits', sourceFileName),
    recurringDebtPayments: field(application.declaredMonthlyDebtPayments, 0.91, sourceDoc('recurringDebtPayments'), 'Detected recurring payments', sourceFileName),
  }
}

async function extractDocuments({ application, sampleId, sourceFileName = '', sourceDoc = '' }) {
  if (!application || typeof application !== 'object') throw new Error('Application data is required')
  if (!sampleSets.some((item) => item.id === sampleId)) throw new Error('Unknown sample set')
  return buildMockExtraction(application, sampleId, sourceFileName, sourceDoc)
}

module.exports = { extractDocuments, sampleSets, inferSampleId, today, buildMockExtraction }
