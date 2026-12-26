const crypto = require('node:crypto')
const express = require('express')
const multer = require('multer')
const DocumentAnalysis = require('../models/DocumentIntake/DocumentAnalysis')
const IntakeReport = require('../models/DocumentIntake/IntakeReport')
const IntakeTemplate = require('../models/DocumentIntake/IntakeTemplate')
const IntakeUsage = require('../models/DocumentIntake/IntakeUsage')
const {
  DOCUMENT_TYPES,
  DocumentProcessingError,
  createLocalDocumentProvider,
} = require('../services/intake/documentProvider')
const { answerQuestion } = require('../services/intake/questionAnswer')
const { createIntakeExport } = require('../services/intake/report')
const { SINGLE_TENANT_ID, scopeTenant } = require('../services/intake/tenant')

const router = express.Router()
const MAX_BATCH_FILES = 10
const MAX_FIELDS_TO_FIND = 30
const DEFAULT_RETENTION_DAYS = 30
const RETENTION_DAYS = parseRetentionDays(process.env.DOCUMENT_INTAKE_RETENTION_DAYS)
const documentProvider = createLocalDocumentProvider()

const samples = Object.freeze([
  {
    id: 'invoice',
    name: 'Sample invoice',
    description: 'A fictional invoice with line items and totals.',
    documentType: 'invoice',
    fileName: 'invoice.pdf',
    mediaType: 'application/pdf',
  },
  {
    id: 'receipt',
    name: 'Sample receipt',
    description: 'A fictional purchase receipt image.',
    documentType: 'receipt',
    fileName: 'receipt.jpg',
    mediaType: 'image/jpeg',
  },
  {
    id: 'contract',
    name: 'Sample contract',
    description: 'A fictional service agreement.',
    documentType: 'contract',
    fileName: 'contract.pdf',
    mediaType: 'application/pdf',
  },
  {
    id: 'scanned-form',
    name: 'Scanned form',
    description: 'A fictional scanned form for OCR testing.',
    documentType: 'form',
    fileName: 'scanned-form.pdf',
    mediaType: 'application/pdf',
  },
].map((sample) => ({
  ...sample,
  fileUrl: `/document-intake-test-data/${sample.fileName}`,
})))

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_BATCH_FILES },
})

function parseRetentionDays(value) {
  if (value === undefined || value === '') return DEFAULT_RETENTION_DAYS
  const days = Number(value)
  if (!Number.isSafeInteger(days) || days < 1 || days > 3650) {
    throw new Error('DOCUMENT_INTAKE_RETENTION_DAYS must be a whole number from 1 to 3650.')
  }
  return days
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function parseStringArray(value, label, maxCount = MAX_FIELDS_TO_FIND) {
  if (value === undefined || value === null || value === '') return []
  let parsed = value
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value)
    } catch {
      throw httpError(400, `${label} must be valid JSON.`)
    }
  }
  if (!Array.isArray(parsed) || parsed.length > maxCount) {
    throw httpError(400, `${label} must be a list of at most ${maxCount} values.`)
  }

  const normalized = parsed.map((item) => (typeof item === 'string' ? item.trim() : ''))
  if (normalized.some((item) => !item || item.length > 80)) {
    throw httpError(400, `${label} values must contain 1 to 80 characters.`)
  }
  return [...new Set(normalized)]
}

function normalizeDocumentType(value) {
  if (value === undefined || value === '' || value === 'auto') return 'auto'
  if (!DOCUMENT_TYPES.includes(value)) {
    throw httpError(400, 'Choose a supported document type or use Auto-detect.')
  }
  return value
}

function normalizeAnalysis(analysis, fieldsToFind, templateId) {
  const fields = analysis.fields.map((field) => ({
    ...field,
    originalValue: field.value,
    confirmed: false,
  }))
  const existingLabels = new Set(fields.map((field) => field.label.trim().toLowerCase()))
  for (const label of fieldsToFind) {
    if (existingLabels.has(label.toLowerCase())) continue
    fields.push({
      label,
      value: null,
      originalValue: null,
      confidence: null,
      sourcePage: null,
      sourceText: '',
      confirmed: false,
    })
  }

  return {
    ...analysis,
    detectedDocumentType: analysis.documentType,
    documentType: analysis.documentType,
    fields,
    fieldsToFind,
    templateId,
  }
}

function serializeDocument(document) {
  const result = document.toObject ? document.toObject() : document
  delete result.content
  delete result.tenantId
  return result
}

function serializeAnalysis(analysis) {
  const result = analysis.toObject ? analysis.toObject() : analysis
  delete result.tenantId
  delete result.audit
  return result
}

function serializeTemplate(template) {
  const result = template.toObject ? template.toObject() : template
  delete result.tenantId
  return result
}

function safeReportName(analysis, format, version = null) {
  const base = analysis.fileName.replace(/\.[^.]+$/, '').replace(/[^a-z0-9_-]+/gi, '-').slice(0, 80) || 'document'
  const suffix = version === null ? '' : `-review-v${version}`
  return `${base}${suffix}.${format}`
}

function retentionExpiry(from = new Date()) {
  return new Date(from.getTime() + RETENTION_DAYS * 24 * 60 * 60 * 1000)
}

function monthKey(date = new Date()) {
  return date.toISOString().slice(0, 7)
}

function documentTypeWithOverride(result, requestedType) {
  return requestedType === 'auto'
    ? result.documentType
    : requestedType
}

function normalizeTemplateFields(fields) {
  const normalized = parseStringArray(fields, 'Template fields')
  if (normalized.length === 0) throw httpError(400, 'At least one template field is required.')
  return normalized
}

router.get('/samples', (_req, res) => {
  res.json({ samples })
})

router.get('/templates', asyncRoute(async (req, res) => {
  const documentType = req.query.documentType
  const query = documentType && DOCUMENT_TYPES.includes(documentType)
    ? scopeTenant({ documentType })
    : scopeTenant()
  const templates = await IntakeTemplate.find(query).sort({ documentType: 1, name: 1 }).lean()
  res.json({ templates: templates.map(serializeTemplate) })
}))

router.post('/templates', asyncRoute(async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  const documentType = req.body?.documentType
  if (!name || name.length > 80) throw httpError(400, 'Template name must contain 1 to 80 characters.')
  if (!DOCUMENT_TYPES.includes(documentType)) throw httpError(400, 'Choose a supported template document type.')

  const template = await IntakeTemplate.create({
    tenantId: SINGLE_TENANT_ID,
    name,
    documentType,
    fields: normalizeTemplateFields(req.body?.fields),
  })
  res.status(201).json({ template: serializeTemplate(template) })
}))

router.delete('/templates/:id', asyncRoute(async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw httpError(404, 'Template not found.')
  const template = await IntakeTemplate.findOneAndDelete(scopeTenant({ _id: req.params.id }))
  if (!template) throw httpError(404, 'Template not found.')
  res.status(204).end()
}))

router.get('/usage', asyncRoute(async (_req, res) => {
  const usage = await IntakeUsage.findOne(scopeTenant({ month: monthKey() })).lean()
  res.json({
    month: monthKey(),
    pagesProcessed: usage?.pagesProcessed || 0,
    documentsProcessed: usage?.documentsProcessed || 0,
    retentionDays: RETENTION_DAYS,
  })
}))

router.get('/analyses', asyncRoute(async (_req, res) => {
  const analyses = await DocumentAnalysis.find(scopeTenant())
    .sort({ createdAt: -1 })
    .limit(50)
    .select('publicId fileName mediaType sizeBytes documentType pageCount fields version createdAt expiresAt')
    .lean()
  res.json({ analyses })
}))

router.post('/analyze', upload.array('documents', MAX_BATCH_FILES), asyncRoute(async (req, res) => {
  if (!req.files?.length) throw httpError(400, 'Choose at least one document to analyze.')
  const requestedType = normalizeDocumentType(req.body?.documentType)
  const templateId = typeof req.body?.templateId === 'string' ? req.body.templateId.trim() : ''
  let fieldsToFind = parseStringArray(req.body?.fieldsToFind, 'Fields to find')
  let template = null

  if (templateId) {
    if (!/^[a-f\d]{24}$/i.test(templateId)) throw httpError(404, 'Template not found.')
    template = await IntakeTemplate.findOne(scopeTenant({ _id: templateId })).lean()
    if (!template) throw httpError(404, 'Template not found.')
    fieldsToFind = [...new Set([...template.fields, ...fieldsToFind])].slice(0, MAX_FIELDS_TO_FIND)
  }

  const extracted = []
  for (const file of req.files) {
    const result = await documentProvider.extract({
      buffer: file.buffer,
      fileName: file.originalname,
    })
    const normalized = normalizeAnalysis(result, fieldsToFind, templateId)
    normalized.documentType = documentTypeWithOverride(result, requestedType)
    extracted.push(normalized)
  }

  const now = new Date()
  const records = extracted.map((result) => ({
    ...result,
    publicId: crypto.randomUUID(),
    tenantId: SINGLE_TENANT_ID,
    documentType: requestedType === 'auto' && template
      ? template.documentType
      : result.documentType,
    createdAt: now,
    updatedAt: now,
    expiresAt: retentionExpiry(now),
    audit: [{ action: 'analyzed', details: { extractionMode: result.pages.some((page) => page.extractionMode === 'ocr') ? 'ocr' : 'text' }, at: now }],
  }))

  const saved = await DocumentAnalysis.insertMany(records)
  const pagesProcessed = records.reduce((total, record) => total + (record.pageCount || record.pages.length), 0)
  try {
    await IntakeUsage.updateOne(
      scopeTenant({ month: monthKey(now) }),
      {
        $inc: { pagesProcessed, documentsProcessed: records.length },
        $set: { updatedAt: now },
      },
      { upsert: true },
    )
  } catch (error) {
    await DocumentAnalysis.deleteMany(scopeTenant({ publicId: { $in: saved.map((record) => record.publicId) } }))
    throw error
  }

  res.status(201).json({ analyses: saved.map(serializeAnalysis) })
}))

router.get('/analyses/:id', asyncRoute(async (req, res) => {
  const analysis = await DocumentAnalysis.findOne(scopeTenant({ publicId: req.params.id })).lean()
  if (!analysis) throw httpError(404, 'Document analysis not found.')
  res.json({ analysis: serializeAnalysis(analysis) })
}))

router.patch('/analyses/:id', asyncRoute(async (req, res) => {
  const analysis = await DocumentAnalysis.findOne(scopeTenant({ publicId: req.params.id }))
  if (!analysis) throw httpError(404, 'Document analysis not found.')
  if (!Number.isSafeInteger(req.body?.version) || req.body.version !== analysis.version) {
    throw httpError(409, 'This analysis changed. Reload it before saving your review.')
  }

  const corrections = req.body?.corrections === undefined ? [] : req.body.corrections
  if (!Array.isArray(corrections) || corrections.length > analysis.fields.length) {
    throw httpError(400, 'Corrections must be a list of document fields.')
  }

  const updatedFields = analysis.fields.map((field) => field.toObject())
  for (const correction of corrections) {
    if (!Number.isSafeInteger(correction?.index) || !updatedFields[correction.index]) {
      throw httpError(400, 'A correction references an unknown field.')
    }
    if (typeof correction.value !== 'string' || correction.value.length > 2000) {
      throw httpError(400, 'Field corrections must be text of at most 2000 characters.')
    }
    const field = updatedFields[correction.index]
    if (!field.confirmed) field.originalValue = field.value
    field.value = correction.value
    field.confirmed = true
  }

  let documentType = analysis.documentType
  if (req.body?.documentType !== undefined) {
    documentType = normalizeDocumentType(req.body.documentType)
    if (documentType === 'auto') documentType = analysis.detectedDocumentType
  }

  const now = new Date()
  const updated = await DocumentAnalysis.findOneAndUpdate(
    scopeTenant({ publicId: req.params.id, version: analysis.version }),
    {
      $set: { fields: updatedFields, documentType, updatedAt: now },
      $inc: { version: 1 },
      $push: {
        audit: {
          action: 'reviewed',
          details: { correctedFields: corrections.length, documentType },
          at: now,
        },
      },
    },
    { new: true, runValidators: true },
  )
  if (!updated) throw httpError(409, 'This analysis changed. Reload it before saving your review.')
  res.json({ analysis: serializeAnalysis(updated) })
}))

router.post('/analyses/:id/questions', asyncRoute(async (req, res) => {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : ''
  if (!question || question.length > 500) throw httpError(400, 'Ask a question of up to 500 characters.')
  const analysis = await DocumentAnalysis.findOne(scopeTenant({ publicId: req.params.id }))
    .select('pages fullText')
    .lean()
  if (!analysis) throw httpError(404, 'Document analysis not found.')
  res.json(answerQuestion({ ...analysis, question }))
}))

router.get('/analyses/:id/export/:format', asyncRoute(async (req, res) => {
  const analysis = await DocumentAnalysis.findOne(scopeTenant({ publicId: req.params.id })).lean()
  if (!analysis) throw httpError(404, 'Document analysis not found.')
  const exported = await createIntakeExport(analysis, req.params.format)
  res.setHeader('Content-Type', exported.contentType)
  res.setHeader('Content-Disposition', `attachment; filename="${safeReportName(analysis, req.params.format)}"`)
  res.setHeader('Content-Length', exported.buffer.length)
  res.end(exported.buffer)
}))

router.post('/analyses/:id/save', asyncRoute(async (req, res) => {
  const analysis = await DocumentAnalysis.findOne(scopeTenant({ publicId: req.params.id })).lean()
  if (!analysis) throw httpError(404, 'Document analysis not found.')
  const format = req.body?.format || 'pdf'
  const exported = await createIntakeExport(analysis, format)
  const versionedAnalysis = await DocumentAnalysis.findOneAndUpdate(
    scopeTenant({ publicId: analysis.publicId }),
    { $inc: { reportVersionCounter: 1 } },
    { new: true },
  ).select('reportVersionCounter').lean()
  if (!versionedAnalysis) throw httpError(404, 'Document analysis not found.')
  const version = versionedAnalysis.reportVersionCounter
  const document = await IntakeReport.create({
    publicId: crypto.randomUUID(),
    tenantId: SINGLE_TENANT_ID,
    analysisId: analysis.publicId,
    name: safeReportName(analysis, format, version),
    version,
    format,
    contentType: exported.contentType,
    content: exported.buffer,
    createdAt: new Date(),
    expiresAt: retentionExpiry(),
  })
  res.status(201).json({ document: serializeDocument(document) })
}))

router.get('/documents', asyncRoute(async (_req, res) => {
  const documents = await IntakeReport.find(scopeTenant())
    .sort({ createdAt: -1 })
    .limit(100)
    .select('publicId analysisId name version format contentType createdAt expiresAt')
    .lean()
  res.json({ documents })
}))

router.get('/documents/:id/download', asyncRoute(async (req, res) => {
  const document = await IntakeReport.findOne(scopeTenant({ publicId: req.params.id }))
    .select('+content')
  if (!document) throw httpError(404, 'Saved report not found.')
  res.setHeader('Content-Type', document.contentType)
  res.setHeader('Content-Disposition', `attachment; filename="${document.name}"`)
  res.setHeader('Content-Length', document.content.length)
  res.end(document.content)
}))

router.delete('/documents/:id', asyncRoute(async (req, res) => {
  const document = await IntakeReport.findOneAndDelete(scopeTenant({ publicId: req.params.id }))
  if (!document) throw httpError(404, 'Saved report not found.')
  res.status(204).end()
}))

router.delete('/analyses/:id', asyncRoute(async (req, res) => {
  const analysis = await DocumentAnalysis.findOneAndDelete(scopeTenant({ publicId: req.params.id }))
  if (!analysis) throw httpError(404, 'Document analysis not found.')
  await IntakeReport.deleteMany(scopeTenant({ analysisId: analysis.publicId }))
  res.status(204).end()
}))

router.use((error, _req, res, _next) => {
  const uploadError = error instanceof multer.MulterError
  const status = error instanceof DocumentProcessingError
    ? 400
    : error.status
      || (error.code === 11000 ? 409 : null)
      || (['ValidationError', 'CastError'].includes(error.name) ? 400 : null)
      || (uploadError && error.code === 'LIMIT_FILE_SIZE' ? 413 : uploadError ? 400 : 500)
  if (status >= 500) {
    console.error('Document Intake API error', { name: error.name, code: error.code || 'internal_error' })
  }
  res.status(status).json({
    message: status >= 500
      ? 'Unable to complete the Document Intake request.'
      : error.code === 11000
        ? 'A matching template or report version already exists.'
        : error.message,
    code: error.code || undefined,
  })
})

module.exports = router
