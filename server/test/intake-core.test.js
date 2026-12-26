const assert = require('node:assert/strict')
const http = require('node:http')
const test = require('node:test')
const DocumentAnalysis = require('../models/DocumentIntake/DocumentAnalysis')
const { answerQuestion } = require('../services/intake/questionAnswer')
const { createCsvReport, createIntakeExport } = require('../services/intake/report')
const { SINGLE_TENANT_ID, scopeTenant } = require('../services/intake/tenant')

test('question answering quotes matching source lines and reports missing evidence', () => {
  const pages = [{
    pageNumber: 2,
    lines: [
      { text: 'Invoice Number: INV-204' },
      { text: 'Amount Due: $240.00' },
    ],
  }]

  assert.deepEqual(answerQuestion({
    pages,
    question: 'What is the invoice number?',
  }), {
    answer: 'Invoice Number: INV-204',
    citation: { page: 2 },
  })
  assert.deepEqual(answerQuestion({
    pages,
    question: 'What is the delivery address?',
  }), {
    answer: 'Not found in the document.',
    citation: null,
  })
})

test('DOCX question answers do not invent a physical page number', () => {
  assert.deepEqual(answerQuestion({
    pages: [{ pageNumber: null, lines: [{ text: 'Agreement Number: SA-19' }] }],
    question: 'What is the agreement number?',
  }), {
    answer: 'Agreement Number: SA-19',
    citation: { location: 'Page unavailable for this file format.' },
  })
})

test('CSV exports neutralize formula-leading values and server exports PDF and JSON', async () => {
  const analysis = {
    publicId: 'sample-id',
    fileName: 'invoice.pdf',
    mediaType: 'application/pdf',
    sizeBytes: 1024,
    documentType: 'invoice',
    detectedDocumentType: 'invoice',
    documentTypeConfidence: 1,
    pageCount: 1,
    fields: [{
      label: '=HYPERLINK("https://example.invalid")',
      value: '+42',
      originalValue: null,
      confidence: null,
      sourcePage: 1,
      sourceText: 'Value: +42',
    }],
    tables: [],
    fullText: 'Value: +42',
    createdAt: new Date('2026-03-14T12:00:00.000Z'),
  }

  const csv = createCsvReport(analysis).toString('utf8')
  assert.ok(csv.includes(`"'=HYPERLINK(""https://example.invalid"")"`))
  assert.ok(csv.includes(`"'+42"`))

  const json = await createIntakeExport(analysis, 'json')
  assert.equal(json.contentType, 'application/json; charset=utf-8')
  assert.equal(JSON.parse(json.buffer.toString('utf8')).fields[0].value, '+42')
  const pdf = await createIntakeExport(analysis, 'pdf')
  assert.equal(pdf.contentType, 'application/pdf')
  assert.equal(pdf.buffer.subarray(0, 4).toString('ascii'), '%PDF')
})

test('tenant scope always overwrites a supplied tenant identifier', () => {
  assert.deepEqual(scopeTenant({ tenantId: 'another-tenant', publicId: 'sample' }), {
    tenantId: SINGLE_TENANT_ID,
    publicId: 'sample',
  })
})

test('analysis lookup ignores client tenant values and scopes the server query', async () => {
  const express = require('express')
  const router = require('../routes/intake')
  const originalFindOne = DocumentAnalysis.findOne
  let capturedFilter
  DocumentAnalysis.findOne = (filter) => {
    capturedFilter = filter
    return {
      lean: async () => ({
        publicId: 'visible-analysis',
        tenantId: SINGLE_TENANT_ID,
        fileName: 'invoice.pdf',
      }),
    }
  }

  const app = express()
  app.use('/api/intake', router)
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/intake/analyses/visible-analysis?tenantId=attacker`,
      { headers: { 'x-tenant-id': 'attacker' } },
    )
    assert.equal(response.status, 200)
    assert.equal(capturedFilter.tenantId, SINGLE_TENANT_ID)
    assert.equal(capturedFilter.publicId, 'visible-analysis')
  } finally {
    DocumentAnalysis.findOne = originalFindOne
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})
