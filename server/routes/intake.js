const crypto = require('crypto')
const express = require('express')
const multer = require('multer')
const IntakeCase = require('../models/IntakeCase')
const { extractDocuments, sampleSets, inferSampleId } = require('../services/intake/extractDocuments')

const router = express.Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
})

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

router.get('/samples', (_req, res) => {
  res.json({ samples: sampleSets })
})

router.post('/analyze', upload.single('document'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'A PDF, PNG, or JPEG document is required' })
  if (!validateSignature(req.file.buffer)) return res.status(400).json({ message: 'The uploaded file type is not supported' })

  let application
  try {
    application = typeof req.body.application === 'string'
      ? JSON.parse(req.body.application)
      : req.body.application
  } catch (_error) {
    return res.status(400).json({ message: 'Invalid application data' })
  }

  const validationError = validateApplication(application)
  if (validationError) return res.status(400).json({ message: validationError })

  const normalized = normalizedApplication(application)
  const sampleId = inferSampleId(req.file.originalname)

  try {
    const extracted = await extractDocuments({ application: normalized, sampleId })
    const now = new Date()
    const intakeCase = await IntakeCase.create({
      publicId: crypto.randomUUID(),
      status: 'draft',
      application: normalized,
      extracted,
      flags: [],
      audit: [{
        at: now,
        actor: 'demo-user',
        action: 'analyze',
        model: 'mock',
        promptVersion: 'mock-v1',
        changes: { uploadedFileName: req.file.originalname },
      }],
      createdAt: now,
    })

    res.status(201).json(intakeCase)
  } catch (_error) {
    res.status(500).json({ message: 'Unable to analyze the document' })
  }
})

router.get('/cases/:id', async (req, res) => {
  try {
    const intakeCase = await IntakeCase.findOne({ publicId: req.params.id })
    if (!intakeCase) return res.status(404).json({ message: 'Intake case not found' })
    res.json(intakeCase)
  } catch (_error) {
    res.status(500).json({ message: 'Unable to load the intake case' })
  }
})

router.patch('/cases/:id', async (req, res) => {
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
      intakeCase.status = 'confirmed'
    }

    const action = req.body.confirm === true ? 'confirm' : 'correct'
    intakeCase.audit.push({
      at: new Date(),
      actor: 'demo-user',
      action,
      model: 'mock',
      promptVersion: 'mock-v1',
      changes,
    })

    await intakeCase.save()
    res.json(intakeCase)
  } catch (_error) {
    res.status(500).json({ message: 'Unable to save the intake case' })
  }
})

module.exports = router
