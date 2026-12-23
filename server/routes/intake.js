const crypto = require('crypto')
const express = require('express')
const multer = require('multer')
const IntakeCase = require('../models/IntakeCase')
const IntakeDocument = require('../models/IntakeDocument')
const { extractDocuments, sampleSets, inferSampleId } = require('../services/intake/extractDocuments')
const { INTAKE_RULE_CONFIG, evaluateIntake } = require('../services/intake/rules')
const {
  DEMO_INTAKE_USERS,
  requireIntakeActor,
  requireIntakeAnalyzer,
  requireIntakeReportViewer,
} = require('../services/intake/permissions')
const { planIntakeTransition } = require('../domain/intakeWorkflow')
const { sanitizeIntakeCase } = require('../services/intake/workflowResponse')
const { createIntakeReport, nextReportVersion, reportName } = require('../services/intake/report')
const { extractPackage, findDuplicateHashes, hashDocument } = require('../services/intake/packageDocuments')

const router = express.Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
})

let intakeSettings = {
  ...INTAKE_RULE_CONFIG,
  ruleVersion: 'intake-v2-phase3-v1',
}
let settingsVersion = 1
const settingsAudit = []
let intakeSampleDocuments = sampleSets.map((sample) => ({ ...sample }))

function validateSignature(buffer) {
  if (!buffer || buffer.length < 4) return false
  if (buffer.subarray(0, 4).toString('ascii') === '%PDF') return true
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return true
  return false
}

function validateApplication(application) {
  if (!application || typeof application !== 'object') return 'Application data is required'
  if (!application.fullName?.trim()) return 'Full name is required'
  if (!application.employer?.trim()) return 'Employer is required'

  const numbers = [
    application.declaredMonthlyIncome,
    application.declaredMonthlyDebtPayments,
    application.requestedAmount,
    application.termMonths,
  ]
  if (numbers.some((value) => !Number.isFinite(Number(value)))) return 'All application amounts and terms must be valid numbers'
  if (Number(application.declaredMonthlyIncome) < 0) return 'Declared monthly income cannot be negative'
  if (Number(application.declaredMonthlyDebtPayments) < 0) return 'Declared monthly debt payments cannot be negative'
  if (Number(application.requestedAmount) <= 0) return 'Requested amount must be positive'
  if (!Number.isSafeInteger(Number(application.termMonths)) || Number(application.termMonths) <= 0) return 'Term must be a positive whole number'
  return null
}

function normalizedApplication(application) {
  return {
    fullName: application.fullName.trim(),
    employer: application.employer.trim(),
    declaredMonthlyIncome: Number(application.declaredMonthlyIncome),
    declaredMonthlyDebtPayments: Number(application.declaredMonthlyDebtPayments),
    requestedAmount: Number(application.requestedAmount),
    termMonths: Number(application.termMonths),
  }
}

function emptyExtraction() {
  const fieldNames = [
    'employeeName', 'employer', 'payPeriod', 'grossPay', 'netPay', 'payFrequency',
    'accountHolderName', 'statementPeriod', 'salaryDeposits', 'recurringDebtPayments',
  ]
  return Object.fromEntries(fieldNames.map((fieldName) => [
    fieldName,
    {
      value: null,
      originalValue: null,
      confidence: 0,
      sourceDoc: 'draft',
      evidence: '',
    },
  ]))
}

function makeDocumentChecklist(incomeComplete = false) {
  return [
    { key: 'income', label: 'Income evidence', required: true, complete: incomeComplete },
    { key: 'identity', label: 'Identity document', required: false, complete: false },
    { key: 'debt', label: 'Debt statement', required: false, complete: false },
  ]
}

function auditEntry(actor, action, from, to, reason = '', changes = {}, before = null, after = null) {
  return {
    at: new Date(),
    actor: `${actor.name} (${actor.role})`,
    actorId: actor.id,
    actorName: actor.name,
    role: actor.role,
    action,
    from,
    to,
    reason,
    before,
    after,
    model: 'mock',
    promptVersion: intakeSettings.ruleVersion,
    changes,
  }
}

function documentResponse(document) {
  const result = document.toObject()
  delete result.pdfBuffer
  return result
}

function sendPdf(res, pdfBuffer, name, disposition = 'inline') {
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `${disposition}; filename="${name}"`)
  res.setHeader('Content-Length', pdfBuffer.length)
  res.end(pdfBuffer)
}

function settingsResponse() {
  return {
    settings: { ...intakeSettings },
    version: settingsVersion,
    audit: settingsAudit,
  }
}

function parseDocumentTypes(body) {
  if (!body?.documentTypes) return []
  try {
    const parsed = typeof body.documentTypes === 'string'
      ? JSON.parse(body.documentTypes)
      : body.documentTypes
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    throw new Error(`Invalid document types: ${error.message}`)
  }
}

function normalizeDocumentTypes(types, count) {
  const supportedTypes = new Set(['payslip', 'identity', 'bank_statement'])
  if (types.length !== count || types.some((type) => !supportedTypes.has(type))) return null
  return types
}

function validateSettings(body) {
  const settings = body?.settings
  if (!settings || typeof settings !== 'object') return { ok: false, message: 'Settings are required' }

  const numericKeys = [
    'incomeMismatchThreshold',
    'stalePayPeriodDays',
    'minimumConfidence',
    'dtiThreshold',
    'annualInterestRate',
  ]
  for (const key of numericKeys) {
    if (!Number.isFinite(Number(settings[key]))) {
      return { ok: false, message: `${key} must be a valid number` }
    }
  }
  if (Number(settings.incomeMismatchThreshold) < 0 || Number(settings.incomeMismatchThreshold) > 1) {
    return { ok: false, message: 'Income mismatch threshold must be between 0 and 1' }
  }
  if (!Number.isSafeInteger(Number(settings.stalePayPeriodDays)) || Number(settings.stalePayPeriodDays) < 0) {
    return { ok: false, message: 'Stale pay period days must be a positive whole number' }
  }
  if (Number(settings.minimumConfidence) < 0 || Number(settings.minimumConfidence) > 1) {
    return { ok: false, message: 'Minimum confidence must be between 0 and 1' }
  }
  if (Number(settings.dtiThreshold) < 0 || Number(settings.dtiThreshold) > 1) {
    return { ok: false, message: 'DTI threshold must be between 0 and 1' }
  }
  if (Number(settings.annualInterestRate) < 0 || Number(settings.annualInterestRate) > 1) {
    return { ok: false, message: 'Annual interest rate must be between 0 and 1' }
  }

  return {
    ok: true,
    settings: {
      incomeMismatchThreshold: Number(settings.incomeMismatchThreshold),
      stalePayPeriodDays: Number(settings.stalePayPeriodDays),
      minimumConfidence: Number(settings.minimumConfidence),
      dtiThreshold: Number(settings.dtiThreshold),
      annualInterestRate: Number(settings.annualInterestRate),
    },
  }
}

router.get('/demo-users', (_req, res) => {
  res.json(DEMO_INTAKE_USERS)
})

router.get('/samples', (_req, res) => {
  res.json({ samples: intakeSampleDocuments })
})

router.get('/admin/settings', requireIntakeActor, (req, res) => {
  if (req.intakeActor.role !== 'Admin') return res.status(403).json({ message: 'Only Admin can view intake settings' })
  res.json(settingsResponse())
})

router.patch('/admin/settings', requireIntakeActor, (req, res) => {
  if (req.intakeActor.role !== 'Admin') return res.status(403).json({ message: 'Only Admin can update intake settings' })

  const version = req.body?.version
  if (!Number.isSafeInteger(version) || version < 1) {
    return res.status(400).json({ message: 'A valid settings version is required' })
  }
  if (version !== settingsVersion) {
    return res.status(409).json({ message: 'Intake settings have changed; reload and retry' })
  }

  const validation = validateSettings(req.body)
  if (!validation.ok) return res.status(400).json({ message: validation.message })

  const previous = { ...intakeSettings }
  settingsVersion += 1
  intakeSettings = {
    ...validation.settings,
    ruleVersion: `intake-v2-phase3-v${settingsVersion}`,
  }
  settingsAudit.push({
    actorId: req.intakeActor.id,
    actorName: req.intakeActor.name,
    role: req.intakeActor.role,
    action: 'updateSettings',
    before: previous,
    after: intakeSettings,
    at: new Date().toISOString(),
  })
  res.json(settingsResponse())
})

router.get('/admin/sample-documents', requireIntakeActor, (req, res) => {
  if (req.intakeActor.role !== 'Admin') return res.status(403).json({ message: 'Only Admin can manage sample documents' })
  res.json({ samples: intakeSampleDocuments })
})

router.patch('/admin/sample-documents/:id', requireIntakeActor, (req, res) => {
  if (req.intakeActor.role !== 'Admin') return res.status(403).json({ message: 'Only Admin can manage sample documents' })

  const sample = intakeSampleDocuments.find((item) => item.id === req.params.id)
  if (!sample) return res.status(404).json({ message: 'Sample document not found' })

  const name = req.body?.name
  const description = req.body?.description
  if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ message: 'A sample name is required' })
  if (typeof description !== 'string' || !description.trim()) return res.status(400).json({ message: 'A sample description is required' })

  sample.name = name.trim()
  sample.description = description.trim()
  res.json({ sample })
})

router.get('/admin/audit', requireIntakeActor, async (req, res) => {
  if (req.intakeActor.role !== 'Admin') return res.status(403).json({ message: 'Only Admin can view intake audit' })
  try {
    const cases = await IntakeCase.find()
      .select('publicId audit')
      .sort({ createdAt: -1 })
      .lean()
    res.json({ cases })
  } catch (error) {
    console.error('Unable to load intake audit:', error.message)
    res.status(500).json({ message: 'Unable to load intake audit' })
  }
})

router.get('/cases', requireIntakeActor, async (req, res) => {
  try {
    const query = req.intakeActor.role === 'Applicant'
      ? { ownerId: req.intakeActor.id }
      : {}
    const cases = await IntakeCase.find(query).sort({ createdAt: -1 })
    res.json(cases.map((intakeCase) => sanitizeIntakeCase(intakeCase, req.intakeActor)))
  } catch (error) {
    console.error('Unable to load intake cases:', error.message)
    res.status(500).json({ message: 'Unable to load intake cases' })
  }
})

router.post('/cases', requireIntakeActor, async (req, res) => {
  if (req.intakeActor.role !== 'Applicant') {
    return res.status(403).json({ message: 'Only an Applicant can save a draft' })
  }

  const validationError = validateApplication(req.body?.application)
  if (validationError) return res.status(400).json({ message: validationError })

  const application = normalizedApplication(req.body.application)
  const now = new Date()
  try {
    const intakeCase = await IntakeCase.create({
      publicId: crypto.randomUUID(),
      status: 'Draft',
      ownerId: req.intakeActor.id,
      ownerName: req.intakeActor.name,
      createdById: req.intakeActor.id,
      createdByName: req.intakeActor.name,
      version: 1,
      application,
      extracted: emptyExtraction(),
      summary: { status: 'Blocked', findingCount: 0, overallConfidence: 0 },
      findings: [],
      comparisons: [],
      ruleVersion: intakeSettings.ruleVersion,
      documentChecklist: makeDocumentChecklist(false),
      sourceFileName: '',
      flags: [],
      audit: [auditEntry(req.intakeActor, 'saveDraft', 'Draft', 'Draft', '', {}, null, null)],
      createdAt: now,
    })
    res.status(201).json(sanitizeIntakeCase(intakeCase, req.intakeActor))
  } catch (error) {
    console.error('Unable to save intake draft:', error.message)
    res.status(500).json({ message: 'Unable to save the intake draft' })
  }
})

router.post('/analyze', requireIntakeAnalyzer, upload.single('document'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'A PDF, PNG, or JPEG document is required' })
  if (!validateSignature(req.file.buffer)) return res.status(400).json({ message: 'The uploaded file type is not supported' })

  let application
  try {
    application = typeof req.body.application === 'string'
      ? JSON.parse(req.body.application)
      : req.body.application
  } catch (error) {
    console.error('Unable to parse intake application:', error.message)
    return res.status(400).json({ message: 'Invalid application data' })
  }

  const validationError = validateApplication(application)
  if (validationError) return res.status(400).json({ message: validationError })

  const normalized = normalizedApplication(application)

  try {
    const sampleId = inferSampleId(req.file.originalname)
    const extracted = await extractDocuments({
      application: normalized,
      sampleId,
      sourceFileName: req.file.originalname,
    })
    const evaluation = evaluateIntake({ application: normalized, extracted, config: intakeSettings })
    const now = new Date()
    const intakeCase = await IntakeCase.create({
      publicId: crypto.randomUUID(),
      status: 'Draft',
      ownerId: req.intakeActor.id,
      ownerName: req.intakeActor.name,
      createdById: req.intakeActor.id,
      createdByName: req.intakeActor.name,
      version: 1,
      application: normalized,
      extracted,
      summary: evaluation.summary,
      findings: evaluation.findings,
      comparisons: evaluation.comparisons,
      ruleVersion: evaluation.ruleVersion,
      sourceFileName: req.file.originalname,
      documentChecklist: makeDocumentChecklist(true),
      flags: evaluation.findings.map(({ code, severity, message }) => ({ code, severity, message })),
      audit: [auditEntry(req.intakeActor, 'analyze', 'Draft', 'Draft', '', { uploadedFileName: req.file.originalname })],
      createdAt: now,
    })

    res.status(201).json(intakeCase)
  } catch (error) {
    if (error?.message === 'Reports cannot be used as analysis input') {
      return res.status(400).json({ message: error.message })
    }
    console.error('Unable to analyze intake document:', error.message)
    res.status(500).json({ message: 'Unable to analyze the document' })
  }
})

router.get('/cases/:id/report/download', requireIntakeReportViewer, async (req, res) => {
  try {
    const intakeCase = await IntakeCase.findOne({ publicId: req.params.id })
    if (!intakeCase) return res.status(404).json({ message: 'Intake case not found' })

    const pdfBuffer = await createIntakeReport({
      intakeCase,
      actor: req.intakeActor,
    })
    sendPdf(res, pdfBuffer, reportName(intakeCase.publicId, 0), 'attachment')
  } catch (error) {
    console.error('Unable to generate intake report:', error.message)
    res.status(500).json({ message: 'Unable to generate the intake report' })
  }
})

router.post('/cases/:id/report/save', requireIntakeAnalyzer, async (req, res) => {
  try {
    const intakeCase = await IntakeCase.findOne({ publicId: req.params.id })
    if (!intakeCase) return res.status(404).json({ message: 'Intake case not found' })

    const existingVersions = await IntakeDocument.find({ applicationId: intakeCase.publicId })
      .select('version')
      .lean()
    const version = nextReportVersion(existingVersions.map((document) => document.version))
    const name = reportName(intakeCase.publicId, version)
    const pdfBuffer = await createIntakeReport({
      intakeCase,
      actor: req.intakeActor,
    })

    const document = await IntakeDocument.create({
      publicId: crypto.randomUUID(),
      applicationId: intakeCase.publicId,
      type: 'report',
      name,
      version,
      creator: {
        id: req.intakeActor.id,
        name: req.intakeActor.name,
        role: req.intakeActor.role,
      },
      sourceFileName: intakeCase.sourceFileName || 'Unknown source file',
      ruleVersion: intakeCase.ruleVersion,
      pdfBuffer,
    })

    res.status(201).json(documentResponse(document))
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'The report version already exists. Retry to create a new version.' })
    }
    console.error('Unable to save intake report:', error.message)
    res.status(500).json({ message: 'Unable to save the intake report' })
  }
})

router.get('/documents', requireIntakeReportViewer, async (req, res) => {
  try {
    const type = req.query.type
    if (type && type !== 'all' && type !== 'report') {
      return res.status(400).json({ message: 'Unsupported document type' })
    }

    const query = type && type !== 'all' ? { type } : {}
    const documents = await IntakeDocument.find(query)
      .select('-pdfBuffer')
      .sort({ createdAt: -1 })
      .lean()
    res.json({ documents })
  } catch (error) {
    console.error('Unable to load document list:', error.message)
    res.status(500).json({ message: 'Unable to load the document list' })
  }
})

router.get('/documents/:id/download', requireIntakeReportViewer, async (req, res) => {
  try {
    const document = await IntakeDocument.findOne({ publicId: req.params.id })
      .select('+pdfBuffer')
    if (!document) return res.status(404).json({ message: 'Document not found' })

    sendPdf(res, document.pdfBuffer, document.name, 'attachment')
  } catch (error) {
    console.error('Unable to download intake document:', error.message)
    res.status(500).json({ message: 'Unable to download the document' })
  }
})

router.get('/cases/:id', requireIntakeActor, async (req, res) => {
  try {
    const intakeCase = await IntakeCase.findOne({ publicId: req.params.id })
    if (!intakeCase) return res.status(404).json({ message: 'Intake case not found' })
    if (req.intakeActor.role === 'Applicant' && intakeCase.ownerId !== req.intakeActor.id) {
      return res.status(403).json({ message: 'Applicants can only view their own applications' })
    }
    res.json(sanitizeIntakeCase(intakeCase, req.intakeActor))
  } catch (error) {
    console.error('Unable to load intake case:', error.message)
    res.status(500).json({ message: 'Unable to load the intake case' })
  }
})

router.patch('/cases/:id', requireIntakeAnalyzer, async (req, res) => {
  try {
    const intakeCase = await IntakeCase.findOne({ publicId: req.params.id })
    if (!intakeCase) return res.status(404).json({ message: 'Intake case not found' })

    const changes = req.body.corrections && typeof req.body.corrections === 'object'
      ? req.body.corrections
      : {}

    for (const [fieldName, value] of Object.entries(changes)) {
      if (!intakeCase.extracted[fieldName]) continue
      intakeCase.extracted[fieldName].value = value
    }

    if (req.body.confirm === true) {
      intakeCase.status = 'Submitted'
    }

    const evaluation = evaluateIntake({
      application: intakeCase.application,
      extracted: intakeCase.extracted,
      config: intakeSettings,
    })
    intakeCase.summary = evaluation.summary
    intakeCase.findings = evaluation.findings
    intakeCase.comparisons = evaluation.comparisons
    intakeCase.ruleVersion = evaluation.ruleVersion
    intakeCase.flags = evaluation.findings.map(({ code, severity, message }) => ({ code, severity, message }))
    intakeCase.version += 1
    intakeCase.audit.push(auditEntry(
      req.intakeActor,
      req.body.confirm === true ? 'confirm' : 'correct',
      intakeCase.status,
      intakeCase.status,
      '',
      changes,
    ))

    await intakeCase.save()
    res.json(intakeCase)
  } catch (error) {
    console.error('Unable to save intake case:', error.message)
    res.status(500).json({ message: 'Unable to save the intake case' })
  }
})

router.post('/cases/:id/documents', requireIntakeActor, upload.array('documents', 3), async (req, res) => {
  if (req.intakeActor.role !== 'Applicant') {
    return res.status(403).json({ message: 'Only an Applicant can upload documents' })
  }
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ message: 'A PDF, PNG, or JPEG document is required' })
  }
  if (req.files.some((file) => !validateSignature(file.buffer))) {
    return res.status(400).json({ message: 'One or more uploaded file types are not supported' })
  }

  try {
    const intakeCase = await IntakeCase.findOne({ publicId: req.params.id })
    if (!intakeCase) return res.status(404).json({ message: 'Intake case not found' })
    if (intakeCase.ownerId !== req.intakeActor.id) {
      return res.status(403).json({ message: 'Applicants can only upload to their own applications' })
    }
    if (!['Draft', 'ReturnedForInfo'].includes(intakeCase.status)) {
      return res.status(409).json({ message: 'Documents cannot be uploaded in this state' })
    }

    let documentTypes
    try {
      documentTypes = normalizeDocumentTypes(parseDocumentTypes(req.body), req.files.length)
    } catch (error) {
      return res.status(400).json({ message: error.message })
    }
    if (!documentTypes) {
      return res.status(400).json({ message: 'Document types must match the uploaded documents' })
    }
    const packageDocuments = req.files.map((file, index) => ({
      fileName: file.originalname,
      documentType: documentTypes[index],
      hash: hashDocument(file.buffer),
      size: file.size,
      uploadedAt: new Date(),
    }))

    const requestDuplicates = findDuplicateHashes(req.files.map((file) => ({
      fileName: file.originalname,
      buffer: file.buffer,
    })))
    if (requestDuplicates.length > 0) {
      return res.status(409).json({
        message: `Duplicate document detected: ${requestDuplicates[0].fileName}`,
        duplicates: requestDuplicates,
      })
    }

    const hashes = packageDocuments.map((document) => document.hash)
    const existingCases = await IntakeCase.find({
      'packageDocuments.hash': { $in: hashes },
    }).select('publicId packageDocuments').lean()
    const existingDuplicates = []
    for (const existingCase of existingCases) {
      for (const existingDocument of existingCase.packageDocuments || []) {
        const matching = packageDocuments.find((document) => document.hash === existingDocument.hash)
        if (matching) {
          existingDuplicates.push({
            hash: matching.hash,
            fileName: matching.fileName,
            duplicateOfApplicationId: existingCase.publicId,
            duplicateOfFileName: existingDocument.fileName,
          })
        }
      }
    }
    if (existingDuplicates.length > 0) {
      return res.status(409).json({
        message: `Duplicate document detected: ${existingDuplicates[0].fileName}`,
        duplicates: existingDuplicates,
      })
    }

    const packageResult = await extractPackage({
      application: intakeCase.application,
      documents: req.files.map((file, index) => ({
        fileName: file.originalname,
        documentType: documentTypes[index],
      })),
    })
    const extracted = packageResult.extracted
    const evaluation = evaluateIntake({
      application: intakeCase.application,
      extracted,
      config: intakeSettings,
      packageExtractions: packageResult.extractedDocuments,
    })
    intakeCase.extracted = extracted
    intakeCase.summary = evaluation.summary
    intakeCase.findings = evaluation.findings
    intakeCase.comparisons = evaluation.comparisons
    intakeCase.ruleVersion = evaluation.ruleVersion
    intakeCase.flags = evaluation.findings.map(({ code, severity, message }) => ({ code, severity, message }))
    intakeCase.sourceFileName = req.files.map((file) => file.originalname).join(', ')
    intakeCase.packageDocuments = packageDocuments
    const incomeItem = intakeCase.documentChecklist.find((item) => item.key === 'income')
    if (incomeItem) incomeItem.complete = true
    intakeCase.version += 1
    intakeCase.audit.push(auditEntry(
      req.intakeActor,
      'uploadDocument',
      intakeCase.status,
      intakeCase.status,
      '',
      { uploadedFileNames: req.files.map((file) => file.originalname), documentTypes },
    ))
    await intakeCase.save()
    res.json(sanitizeIntakeCase(intakeCase, req.intakeActor))
  } catch (error) {
    if (error?.message === 'Reports cannot be used as analysis input') {
      return res.status(400).json({ message: error.message })
    }
    console.error('Unable to upload intake document:', error.message)
    res.status(500).json({ message: 'Unable to upload the intake document' })
  }
})

router.post('/cases/:id/actions', requireIntakeActor, async (req, res) => {
  const action = req.body?.action
  const reason = req.body?.reason || ''
  const details = req.body?.details || {}

  try {
    const intakeCase = await IntakeCase.findOne({ publicId: req.params.id })
    if (!intakeCase) return res.status(404).json({ message: 'Intake case not found' })

    const plan = planIntakeTransition(intakeCase, req.intakeActor, action, reason, details)
    if (!plan.ok) return res.status(plan.status).json({ message: plan.message })

    const from = intakeCase.status
    intakeCase.status = plan.to
    intakeCase.version += 1

    if (plan.setProcessedById) {
      intakeCase.processedById = req.intakeActor.id
      intakeCase.processedByName = req.intakeActor.name
    }
    if (plan.clearProcessedById) {
      intakeCase.processedById = ''
      intakeCase.processedByName = ''
    }
    if (plan.setUnderwroteById) {
      intakeCase.underwroteById = req.intakeActor.id
      intakeCase.underwroteByName = req.intakeActor.name
    }
    if (plan.resolution) {
      const finding = intakeCase.findings.find((item) => item.code === details.findingCode)
      finding.resolution = {
        status: plan.resolution,
        reason: plan.reason,
        resolvedById: req.intakeActor.id,
        resolvedByName: req.intakeActor.name,
        role: req.intakeActor.role,
        at: new Date(),
      }
    }
    if (plan.recommendation) {
      intakeCase.underwriting = {
        recommendation: plan.recommendation,
        rationale: plan.reason,
        conditions: plan.conditions,
        recommendedById: req.intakeActor.id,
        recommendedByName: req.intakeActor.name,
        recommendedAt: new Date(),
      }
    }
    if (plan.requestedItems) {
      intakeCase.requestedItems = plan.requestedItems
      intakeCase.infoRequest = {
        requestedItems: plan.requestedItems,
        request: plan.reason,
        requestedById: req.intakeActor.id,
        requestedAt: new Date(),
        reply: '',
        repliedAt: null,
      }
    }
    if (plan.reply) {
      intakeCase.infoRequest.reply = plan.reply
      intakeCase.infoRequest.repliedAt = new Date()
    }
    if (plan.approvalRecord) {
      intakeCase.approvalRecords.push({
        ...plan.approvalRecord,
        at: new Date(),
      })
    }

    intakeCase.audit.push(auditEntry(
      req.intakeActor,
      action,
      from,
      intakeCase.status,
      plan.reason,
      details,
      { status: from },
      { status: intakeCase.status },
    ))

    await intakeCase.save()
    res.json(sanitizeIntakeCase(intakeCase, req.intakeActor))
  } catch (error) {
    console.error('Unable to update intake workflow:', error.message)
    res.status(500).json({ message: 'Unable to update the intake workflow' })
  }
})

module.exports = router
