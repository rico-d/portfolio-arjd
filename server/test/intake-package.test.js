const test = require('node:test')
const assert = require('node:assert/strict')
const {
  extractPackage,
  findDuplicateHashes,
  hashDocument,
} = require('../services/intake/packageDocuments')
const { evaluateIntake } = require('../services/intake/rules')

const application = {
  fullName: 'Avery Applicant',
  employer: 'Northstar Labs',
  declaredMonthlyIncome: 8000,
  declaredMonthlyDebtPayments: 900,
  requestedAmount: 25000,
  termMonths: 36,
}

test('package extraction preserves source file metadata', async () => {
  const result = await extractPackage({
    application,
    documents: [
      { fileName: 'clean.pdf', documentType: 'payslip' },
      { fileName: 'income-mismatch.pdf', documentType: 'bank_statement' },
    ],
  })

  assert.equal(result.extracted.employeeName.sourceFileName, 'clean.pdf')
  assert.equal(result.extracted.employeeName.sourcePage, 1)
  assert.equal(result.extractedDocuments.length, 2)
  assert.equal(result.extractedDocuments[1].extracted.grossPay.sourceFileName, 'income-mismatch.pdf')
})

test('package cross-document checks detect name and income inconsistencies', async () => {
  const result = await extractPackage({
    application,
    documents: [
      { fileName: 'clean.pdf', documentType: 'payslip' },
      { fileName: 'name-mismatch.pdf', documentType: 'identity' },
      { fileName: 'income-mismatch.pdf', documentType: 'bank_statement' },
    ],
  })
  const evaluation = evaluateIntake({
    application,
    extracted: result.extracted,
    packageExtractions: result.extractedDocuments,
  })

  assert.equal(evaluation.findings.some((finding) => finding.code === 'package-name-mismatch'), true)
  assert.equal(evaluation.findings.some((finding) => finding.code === 'package-income-mismatch'), true)
})

test('duplicate hashes are detected within a package', () => {
  const buffer = Buffer.from('same document bytes')
  const duplicates = findDuplicateHashes([
    { fileName: 'clean.pdf', buffer },
    { fileName: 'clean-copy.pdf', buffer },
  ])

  assert.equal(duplicates.length, 1)
  assert.equal(duplicates[0].hash, hashDocument(buffer))
  assert.equal(duplicates[0].duplicateOfFileName, 'clean.pdf')
})

test('different document bytes receive different hashes', () => {
  assert.notEqual(
    hashDocument(Buffer.from('document-a')),
    hashDocument(Buffer.from('document-b')),
  )
})
