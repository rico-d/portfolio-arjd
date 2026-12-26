const assert = require('node:assert/strict')
const http = require('node:http')
const test = require('node:test')
const DocumentAnalysis = require('../models/DocumentIntake/DocumentAnalysis')
const IntakeReport = require('../models/DocumentIntake/IntakeReport')
const router = require('../routes/intake')

test('saved report versions use a monotonic counter and omit tenant metadata', async () => {
  const originalFindOne = DocumentAnalysis.findOne
  const originalFindOneAndUpdate = DocumentAnalysis.findOneAndUpdate
  const originalCreate = IntakeReport.create
  const analysis = {
    publicId: 'analysis-for-report-test',
    tenantId: 'single-tenant-demo',
    fileName: 'invoice.pdf',
    mediaType: 'application/pdf',
    sizeBytes: 100,
    documentType: 'invoice',
    detectedDocumentType: 'invoice',
    documentTypeConfidence: 1,
    pageCount: 1,
    fields: [],
    tables: [],
    fullText: 'Invoice Number: TEST-1',
    createdAt: new Date('2026-03-14T12:00:00.000Z'),
  }
  let capturedTenant
  let createdDocument

  DocumentAnalysis.findOne = (filter) => {
    capturedTenant = filter.tenantId
    return { lean: async () => analysis }
  }
  DocumentAnalysis.findOneAndUpdate = (filter, update) => {
    assert.equal(filter.tenantId, 'single-tenant-demo')
    assert.equal(update.$inc.reportVersionCounter, 1)
    return {
      select() { return this },
      lean: async () => ({ reportVersionCounter: 5 }),
    }
  }
  IntakeReport.create = async (document) => {
    createdDocument = document
    return { toObject: () => ({ ...document }) }
  }

  const app = require('express')()
  app.use(require('express').json())
  app.use('/api/intake', router)
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/intake/analyses/${analysis.publicId}/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ format: 'pdf' }),
    })
    const body = await response.json()
    assert.equal(response.status, 201, JSON.stringify(body))
    assert.equal(capturedTenant, 'single-tenant-demo')
    assert.equal(createdDocument.version, 5)
    assert.equal(body.document.name, 'invoice-review-v5.pdf')
    assert.equal(Object.hasOwn(body.document, 'tenantId'), false)
    assert.equal(Object.hasOwn(body.document, 'content'), false)
  } finally {
    DocumentAnalysis.findOne = originalFindOne
    DocumentAnalysis.findOneAndUpdate = originalFindOneAndUpdate
    IntakeReport.create = originalCreate
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
})
