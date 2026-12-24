const express = require('express')
const multer = require('multer')
const {
  DEFAULT_LOAN_SETTINGS,
  planTransition,
  validateLoanSettings,
  calculateLoanDashboard,
  calculateDtiBasisPoints,
  calculateMonthlyPaymentMinor,
  calculateRiskAssessment,
} = require('../domain/loanWorkflow')

const router = express.Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
})

const DEMO_USERS = Object.freeze([
  { id: '000000000000000000000001', name: 'Avery Applicant', role: 'Applicant' },
  { id: '000000000000000000000002', name: 'Morgan Officer', role: 'LoanOfficer' },
  { id: '000000000000000000000003', name: 'Uma Underwriter', role: 'Underwriter' },
  { id: '000000000000000000000004', name: 'Casey Approver', role: 'Approver', approvalLimitMinor: 2000000 },
  { id: '000000000000000000000005', name: 'Jordan Approver', role: 'Approver', approvalLimitMinor: 5000000 },
  { id: '000000000000000000000006', name: 'Robin Admin', role: 'Admin' },
])

const applicant = DEMO_USERS[0]
const officer = DEMO_USERS[1]
const underwriter = DEMO_USERS[2]
const approver = DEMO_USERS[3]
const secondApprover = DEMO_USERS[4]
const DOCUMENT_TYPES = new Set(['identity', 'income', 'debt'])
const COMPLETENESS_KEYS = new Set(['identity', 'income', 'debt', 'purpose'])
const APPROVER_IDS = DEMO_USERS.filter((user) => user.role === 'Approver').map((user) => user.id)
const DEFAULT_SETTINGS = Object.freeze({
  ...DEFAULT_LOAN_SETTINGS,
  approvalLimits: Object.freeze({
    [approver.id]: 2000000,
    [secondApprover.id]: 5000000,
  }),
})
let loanSettings = {
  ...DEFAULT_SETTINGS,
  approvalLimits: { ...DEFAULT_SETTINGS.approvalLimits },
}
let settingsVersion = 1
const settingsAudit = []

function audit(actor, action, from, to, reason = '') {
  return {
    actorId: actor.id,
    actorName: actor.name,
    role: actor.role,
    action,
    from,
    to,
    reason,
    at: new Date().toISOString(),
  }
}

function settingsResponse() {
  return {
    settings: {
      ...loanSettings,
      approvalLimits: { ...loanSettings.approvalLimits },
    },
    version: settingsVersion,
    audit: settingsAudit,
    users: DEMO_USERS,
  }
}

function applySettings(settings) {
  loanSettings = {
    ...settings,
    approvalLimits: { ...settings.approvalLimits },
  }
  for (const user of DEMO_USERS) {
    if (user.role === 'Approver') {
      user.approvalLimitMinor = loanSettings.approvalLimits[user.id]
    }
  }
}

function makeDocumentChecklist() {
  return [
    { type: 'identity', label: 'Identity document', required: true, status: 'Missing', fileName: '', uploadedAt: null, uploadedById: null },
    { type: 'income', label: 'Income evidence', required: true, status: 'Missing', fileName: '', uploadedAt: null, uploadedById: null },
    { type: 'debt', label: 'Debt statement', required: false, status: 'Missing', fileName: '', uploadedAt: null, uploadedById: null },
  ]
}

function makeCompletenessChecklist() {
  return [
    { key: 'identity', label: 'Identity verified', required: true, complete: false },
    { key: 'income', label: 'Income verified', required: true, complete: false },
    { key: 'debt', label: 'Debt statement reviewed', required: true, complete: false },
    { key: 'purpose', label: 'Loan purpose confirmed', required: true, complete: false },
  ]
}

function makeApprovalConditions(status) {
  if (status === 'Approved') {
    return [{
      id: 'condition-employment',
      text: 'Confirm final employment',
      cleared: false,
      clearedById: null,
      clearedAt: null,
    }]
  }
  if (status === 'Disbursed') {
    return [{
      id: 'condition-employment',
      text: 'Confirm final employment',
      cleared: true,
      clearedById: approver.id,
      clearedAt: new Date('2026-01-01T12:00:00.000Z').toISOString(),
    }]
  }
  return []
}

function validateSignature(buffer) {
  if (!buffer || buffer.length < 4) return false
  if (buffer.subarray(0, 4).toString('ascii') === '%PDF') return true
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return true
  return false
}

function normalizePayload(body, monthlyDebtsMinor = 0) {
  const {
    applicantName, purpose, amountMinor, termMonths,
    grossMonthlyIncomeMinor,
  } = body
  if (!applicantName?.trim()) return { error: 'Applicant name is required' }
  if (!purpose?.trim()) return { error: 'Loan purpose is required' }

  const fields = [amountMinor, termMonths, grossMonthlyIncomeMinor, monthlyDebtsMinor]
  if (fields.some((value) => !Number.isSafeInteger(value) || value < 0)) {
    return { error: 'Money and term fields must be safe non-negative integer values' }
  }
  if (amountMinor < loanSettings.amountMinorMin || amountMinor > loanSettings.amountMinorMax) {
    return { error: `Amount must be between ${loanSettings.amountMinorMin} and ${loanSettings.amountMinorMax} minor units` }
  }
  if (grossMonthlyIncomeMinor < 1) {
    return { error: 'Gross income must be positive' }
  }
  if (termMonths < loanSettings.termMonthsMin || termMonths > loanSettings.termMonthsMax) {
    return { error: `Term must be between ${loanSettings.termMonthsMin} and ${loanSettings.termMonthsMax} months` }
  }

  const newMonthlyPaymentMinor = calculateMonthlyPaymentMinor(
    amountMinor,
    termMonths,
    loanSettings.annualRateBasisPoints,
  )
  if (newMonthlyPaymentMinor === null) return { error: 'Unable to calculate the monthly payment' }

  const dtiBasisPoints = calculateDtiBasisPoints(grossMonthlyIncomeMinor, monthlyDebtsMinor, newMonthlyPaymentMinor)
  if (dtiBasisPoints === null) return { error: 'Invalid DTI values' }

  return {
    payload: {
      applicantName: applicantName.trim(),
      purpose: purpose.trim(),
      amountMinor,
      termMonths,
      grossMonthlyIncomeMinor,
      monthlyDebtsMinor,
      newMonthlyPaymentMinor,
      dtiBasisPoints,
      riskFlag: dtiBasisPoints > loanSettings.dtiThresholdBasisPoints,
      riskAssessment: calculateRiskAssessment({
        grossMonthlyIncomeMinor,
        monthlyDebtsMinor,
        newMonthlyPaymentMinor,
        amountMinor,
      }, loanSettings.dtiThresholdBasisPoints),
    },
  }
}

function sanitizeForActor(application, actor) {
  const sanitized = { ...application }
  if (actor.role === 'Applicant') {
    delete sanitized.internalNotes
    delete sanitized.underwriting
  }
  return sanitized
}

function seededApplication(index, status, purpose, amountMinor, termMonths, grossMinor, debtsMinor, paymentMinor) {
  const dtiBasisPoints = Math.round(((debtsMinor + paymentMinor) * 10000) / grossMinor)
  const riskAssessment = calculateRiskAssessment({
    grossMonthlyIncomeMinor: grossMinor,
    monthlyDebtsMinor: debtsMinor,
    newMonthlyPaymentMinor: paymentMinor,
    amountMinor,
  })
  const entries = [audit(applicant, 'create', 'Draft', 'Draft')]

  if (status !== 'Draft') entries.push(audit(applicant, 'submit', 'Draft', 'Submitted'))
  if (status === 'InfoRequested') {
    entries.push(audit(officer, 'requestInfo', 'Submitted', 'InfoRequested', 'Please provide current income evidence'))
  }
  if (['UnderReview', 'PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)) {
    entries.push(audit(officer, 'verifyDocuments', 'Submitted', 'UnderReview'))
  }
  if (['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)) {
    entries.push(audit(underwriter, 'recommendApprove', 'UnderReview', 'PendingApproval'))
  }
  if (status === 'Approved') {
    entries.push(audit(approver, 'approve', 'PendingApproval', 'Approved'))
  }
  if (status === 'Disbursed') {
    entries.push(audit(approver, 'approve', 'PendingApproval', 'PendingApproval'))
    entries.push(audit(secondApprover, 'approve', 'PendingApproval', 'Approved'))
  }
  if (status === 'Declined') {
    entries.push(audit(approver, 'decline', 'PendingApproval', 'Declined', 'Debt profile does not meet demo policy'))
  }
  if (status === 'Disbursed') {
    entries.push(audit(officer, 'disburse', 'Approved', 'Disbursed'))
  }

  return {
    _id: `10000000000000000000000${index}`,
    reference: `LN-2026-${String(index).padStart(4, '0')}`,
    ownerId: applicant.id,
    ownerName: applicant.name,
    applicantName: 'Avery Applicant',
    purpose,
    amountMinor,
    termMonths,
    grossMonthlyIncomeMinor: grossMinor,
    monthlyDebtsMinor: debtsMinor,
    monthlyDebtsEnteredById: status === 'Draft' ? null : officer.id,
    newMonthlyPaymentMinor: paymentMinor,
    dtiBasisPoints,
    riskFlag: dtiBasisPoints > 4000,
    riskAssessment,
    underwriting: ['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)
      ? {
          recommendation: 'Approve',
          rationale: 'Demo underwriting recommendation',
          conditions: ['Approved', 'Disbursed'].includes(status) ? ['Confirm final employment'] : [],
          recommendedById: underwriter.id,
          recommendedByName: underwriter.name,
          recommendedAt: new Date('2026-01-01T12:00:00.000Z').toISOString(),
        }
      : null,
    status,
    version: entries.length + 1,
    createdById: applicant.id,
    verifiedById: ['UnderReview', 'PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status) ? officer.id : null,
    underwroteById: ['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status) ? underwriter.id : null,
    claimedById: null,
    claimedByName: '',
    claimedAt: null,
    statusEnteredAt: new Date('2026-01-01T12:00:00.000Z').toISOString(),
    infoRequest: status === 'InfoRequested'
      ? {
          request: 'Please provide current income evidence',
          requestedById: officer.id,
          requestedAt: new Date('2026-01-01T12:00:00.000Z').toISOString(),
          reply: '',
          repliedAt: null,
        }
      : null,
    documentChecklist: makeDocumentChecklist(),
    documents: [],
    completenessChecklist: makeCompletenessChecklist(),
    approvalRecords: ['Approved', 'Disbursed'].includes(status)
      ? [
          {
            approverId: approver.id,
            approverName: approver.name,
            approvalLimitMinor: approver.approvalLimitMinor,
            approvedAt: new Date('2026-01-01T12:00:00.000Z').toISOString(),
          },
          ...(status === 'Disbursed'
            ? [{
                approverId: secondApprover.id,
                approverName: secondApprover.name,
                approvalLimitMinor: secondApprover.approvalLimitMinor,
                approvedAt: new Date('2026-01-01T12:00:00.000Z').toISOString(),
              }]
            : []),
        ]
      : [],
    approvalConditions: makeApprovalConditions(status),
    internalNotes: [{
      actorId: officer.id,
      actorName: officer.name,
      role: officer.role,
      note: 'Demo internal note',
      at: new Date('2026-01-01T12:00:00.000Z').toISOString(),
    }],
    audit: entries,
    createdAt: new Date('2026-01-01T12:00:00.000Z').toISOString(),
  }
}

function makeSeedApplications() {
  return [
    seededApplication(1, 'Draft', 'Home renovation', 2500000, 36, 800000, 120000, 70000),
    seededApplication(2, 'Submitted', 'Small business inventory', 1800000, 24, 650000, 90000, 90000),
    seededApplication(3, 'UnderReview', 'Vehicle purchase', 3000000, 48, 900000, 180000, 130000),
    seededApplication(4, 'PendingApproval', 'Education financing', 1200000, 24, 600000, 70000, 45000),
    seededApplication(5, 'Approved', 'Medical expenses', 1500000, 18, 1000000, 90000, 60000),
    seededApplication(6, 'Declined', 'Debt consolidation', 2200000, 36, 550000, 220000, 80000),
    seededApplication(7, 'Disbursed', 'Equipment purchase', 4500000, 60, 1500000, 200000, 180000),
    seededApplication(8, 'InfoRequested', 'Home office setup', 900000, 24, 700000, 80000, 40000),
  ]
}

const applications = makeSeedApplications()

function resolveActor(req, res) {
  const userId = req.header('x-loan-user-id')
  const role = req.header('x-loan-role')
  if (!userId) {
    res.status(401).json({ message: 'A demo loan user is required' })
    return null
  }

  const user = DEMO_USERS.find((candidate) => candidate.id === userId)
  if (!user) {
    res.status(401).json({ message: 'Unknown demo loan user' })
    return null
  }
  if (role && role !== user.role) {
    res.status(403).json({ message: 'The selected loan role does not match the demo user' })
    return null
  }
  return user
}

router.get('/demo-users', (_req, res) => {
  res.status(200).json(DEMO_USERS)
})

router.get('/config', (_req, res) => {
  res.status(200).json({
    ...loanSettings,
    approvalLimits: { ...loanSettings.approvalLimits },
    version: settingsVersion,
  })
})

router.get('/settings', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'Admin') return res.status(403).json({ message: 'Only Admin can view loan settings' })
  res.status(200).json(settingsResponse())
})

router.patch('/settings', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'Admin') return res.status(403).json({ message: 'Only Admin can update loan settings' })

  const version = req.body?.version
  if (!Number.isSafeInteger(version) || version < 1) {
    return res.status(400).json({ message: 'A valid settings version is required' })
  }
  if (version !== settingsVersion) {
    return res.status(409).json({ message: 'Loan settings have changed; reload and retry' })
  }

  const validation = validateLoanSettings(req.body, APPROVER_IDS)
  if (!validation.ok) return res.status(400).json({ message: validation.error })

  const changedKeys = Object.keys(validation.settings)
    .filter((key) => JSON.stringify(validation.settings[key]) !== JSON.stringify(loanSettings[key]))
  applySettings(validation.settings)
  settingsVersion += 1
  settingsAudit.push({
    ...audit(actor, 'updateSettings', 'Settings', 'Settings'),
    changes: changedKeys,
  })
  res.status(200).json(settingsResponse())
})

router.get('/dashboard', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'Admin') return res.status(403).json({ message: 'Only Admin can view the loan dashboard' })
  res.status(200).json(calculateLoanDashboard(applications))
})

router.post('/reset', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'Admin') return res.status(403).json({ message: 'Only Admin can reset demo loan data' })

  applications.splice(0, applications.length, ...makeSeedApplications())
  loanSettings = {
    ...DEFAULT_SETTINGS,
    approvalLimits: { ...DEFAULT_SETTINGS.approvalLimits },
  }
  settingsVersion = 1
  settingsAudit.splice(0, settingsAudit.length)
  applySettings(loanSettings)
  res.status(200).json(settingsResponse())
})

router.get('/', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return

  const visible = actor.role === 'Applicant'
    ? applications.filter((item) => item.ownerId === actor.id)
    : applications
  res.json(visible.map((item) => sanitizeForActor(item, actor)))
})

router.get('/:id', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return

  const application = applications.find((item) => item._id === req.params.id)
  if (!application) return res.status(404).json({ message: 'Loan application not found' })
  if (actor.role === 'Applicant' && application.ownerId !== actor.id) {
    return res.status(403).json({ message: 'Applicants can only view their own applications' })
  }
  res.json(sanitizeForActor(application, actor))
})

router.post('/', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'Applicant') return res.status(403).json({ message: 'Only an Applicant can create applications' })

  const normalized = normalizePayload(req.body)
  if (normalized.error) return res.status(400).json({ message: normalized.error })

  const now = new Date()
  const application = {
    _id: `20000000000000000000000${applications.length + 1}`,
    reference: `LN-DEMO-${String(applications.length + 1).padStart(4, '0')}`,
    ownerId: actor.id,
    ownerName: actor.name,
    ...normalized.payload,
    status: 'Draft',
    version: 1,
    createdById: actor.id,
    monthlyDebtsEnteredById: null,
    verifiedById: null,
    underwroteById: null,
    claimedById: null,
    claimedByName: '',
    claimedAt: null,
    statusEnteredAt: now.toISOString(),
    infoRequest: null,
    documentChecklist: makeDocumentChecklist(),
    documents: [],
    completenessChecklist: makeCompletenessChecklist(),
    approvalRecords: [],
    approvalConditions: [],
    internalNotes: [],
    audit: [audit(actor, 'create', 'Draft', 'Draft')],
    createdAt: now.toISOString(),
  }
  applications.unshift(application)
  res.status(201).json(sanitizeForActor(application, actor))
})

router.patch('/:id', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'Applicant') return res.status(403).json({ message: 'Only an Applicant can edit applications' })

  const application = applications.find((item) => item._id === req.params.id)
  if (!application) return res.status(404).json({ message: 'Loan application not found' })
  if (application.ownerId !== actor.id) return res.status(403).json({ message: 'Applicants can only edit their own applications' })
  if (application.status !== 'Draft') return res.status(409).json({ message: 'Only Draft applications can be edited' })

  const version = req.body?.version
  if (!Number.isSafeInteger(version) || version < 1) return res.status(400).json({ message: 'A valid application version is required' })
  if (application.version !== version) return res.status(409).json({ message: 'The application has changed; reload and retry' })

  const normalized = normalizePayload(req.body, application.monthlyDebtsMinor)
  if (normalized.error) return res.status(400).json({ message: normalized.error })

  const from = application.status
  Object.assign(application, normalized.payload)
  application.version += 1
  application.audit.push(audit(actor, 'edit', from, application.status))
  res.json(sanitizeForActor(application, actor))
})

router.delete('/:id', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'Applicant') return res.status(403).json({ message: 'Only an Applicant can delete applications' })

  const applicationIndex = applications.findIndex((item) => item._id === req.params.id)
  if (applicationIndex < 0) return res.status(404).json({ message: 'Loan application not found' })

  const application = applications[applicationIndex]
  if (application.ownerId !== actor.id) return res.status(403).json({ message: 'Applicants can only delete their own applications' })
  if (application.status !== 'Draft') return res.status(409).json({ message: 'Only Draft applications can be deleted' })

  const version = req.body?.version
  if (!Number.isSafeInteger(version) || version < 1) return res.status(400).json({ message: 'A valid application version is required' })
  if (application.version !== version) return res.status(409).json({ message: 'The application has changed; reload and retry' })

  applications.splice(applicationIndex, 1)
  res.status(204).end()
})

router.patch('/:id/completeness', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'LoanOfficer') return res.status(403).json({ message: 'Only a LoanOfficer can update the completeness checklist' })

  const application = applications.find((item) => item._id === req.params.id)
  if (!application) return res.status(404).json({ message: 'Loan application not found' })
  if (application.status !== 'Submitted') return res.status(409).json({ message: 'Completeness can only be updated for Submitted applications' })

  const version = req.body?.version
  if (!Number.isSafeInteger(version) || version < 1) return res.status(400).json({ message: 'A valid application version is required' })
  if (application.version !== version) return res.status(409).json({ message: 'The application has changed; reload and retry' })

  const checklist = req.body?.checklist
  if (!Array.isArray(checklist)
    || checklist.length !== COMPLETENESS_KEYS.size
    || checklist.some((item) => !COMPLETENESS_KEYS.has(item?.key) || typeof item.complete !== 'boolean')) {
    return res.status(400).json({ message: 'A complete checklist with valid keys is required' })
  }
  if (new Set(checklist.map((item) => item.key)).size !== COMPLETENESS_KEYS.size) {
    return res.status(400).json({ message: 'Each completeness checklist key must appear once' })
  }

  const completeByKey = new Map(checklist.map((item) => [item.key, item.complete]))
  application.completenessChecklist = application.completenessChecklist.map((item) => ({
    ...item,
    complete: completeByKey.get(item.key),
  }))
  application.version += 1
  application.audit.push(audit(actor, 'updateCompleteness', application.status, application.status))
  res.json(sanitizeForActor(application, actor))
})

router.patch('/:id/financials', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'LoanOfficer') return res.status(403).json({ message: 'Only a LoanOfficer can update monthly debts' })

  const application = applications.find((item) => item._id === req.params.id)
  if (!application) return res.status(404).json({ message: 'Loan application not found' })
  if (!['Submitted', 'UnderReview'].includes(application.status)) {
    return res.status(409).json({ message: 'Monthly debts can only be updated while an application is under review' })
  }

  const { version, monthlyDebtsMinor } = req.body || {}
  if (!Number.isSafeInteger(version) || version < 1) {
    return res.status(400).json({ message: 'A valid application version is required' })
  }
  if (application.version !== version) {
    return res.status(409).json({ message: 'The application has changed; reload and retry' })
  }
  if (!Number.isSafeInteger(monthlyDebtsMinor) || monthlyDebtsMinor < 0) {
    return res.status(400).json({ message: 'Monthly debts must be a safe non-negative amount' })
  }

  const dtiBasisPoints = calculateDtiBasisPoints(
    application.grossMonthlyIncomeMinor,
    monthlyDebtsMinor,
    application.newMonthlyPaymentMinor,
  )
  if (dtiBasisPoints === null) return res.status(409).json({ message: 'The application has invalid income or payment values' })

  application.monthlyDebtsMinor = monthlyDebtsMinor
  application.monthlyDebtsEnteredById = actor.id
  application.dtiBasisPoints = dtiBasisPoints
  application.riskFlag = dtiBasisPoints > loanSettings.dtiThresholdBasisPoints
  application.riskAssessment = calculateRiskAssessment({
    grossMonthlyIncomeMinor: application.grossMonthlyIncomeMinor,
    monthlyDebtsMinor,
    newMonthlyPaymentMinor: application.newMonthlyPaymentMinor,
    amountMinor: application.amountMinor,
  }, loanSettings.dtiThresholdBasisPoints)
  application.version += 1
  application.audit.push(audit(actor, 'updateMonthlyDebts', application.status, application.status))
  res.json(sanitizeForActor(application, actor))
})

router.post('/:id/notes', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'LoanOfficer') return res.status(403).json({ message: 'Only a LoanOfficer can add internal notes' })

  const application = applications.find((item) => item._id === req.params.id)
  if (!application) return res.status(404).json({ message: 'Loan application not found' })

  const version = req.body?.version
  if (!Number.isSafeInteger(version) || version < 1) return res.status(400).json({ message: 'A valid application version is required' })
  if (application.version !== version) return res.status(409).json({ message: 'The application has changed; reload and retry' })

  const note = req.body?.note
  if (typeof note !== 'string' || !note.trim()) return res.status(400).json({ message: 'A note is required' })

  const now = new Date().toISOString()
  application.internalNotes.push({
    actorId: actor.id,
    actorName: actor.name,
    role: actor.role,
    note: note.trim(),
    at: now,
  })
  application.version += 1
  application.audit.push(audit(actor, 'addNote', application.status, application.status))
  res.json(sanitizeForActor(application, actor))
})

router.post('/:id/documents', upload.single('document'), (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'Applicant') return res.status(403).json({ message: 'Only an Applicant can upload documents' })

  const application = applications.find((item) => item._id === req.params.id)
  if (!application) return res.status(404).json({ message: 'Loan application not found' })
  if (application.ownerId !== actor.id) return res.status(403).json({ message: 'Applicants can only upload documents to their own applications' })
  if (!['Draft', 'Submitted', 'InfoRequested'].includes(application.status)) {
    return res.status(409).json({ message: 'Documents cannot be uploaded for this application state' })
  }

  const version = Number(req.body?.version)
  if (!Number.isSafeInteger(version) || version < 1) return res.status(400).json({ message: 'A valid application version is required' })
  if (application.version !== version) return res.status(409).json({ message: 'The application has changed; reload and retry' })

  const documentType = req.body?.documentType
  if (!DOCUMENT_TYPES.has(documentType)) return res.status(400).json({ message: 'A supported document type is required' })
  if (!req.file) return res.status(400).json({ message: 'A PDF, PNG, or JPEG document is required' })
  if (!validateSignature(req.file.buffer)) return res.status(400).json({ message: 'The uploaded file type is not supported' })

  const checklistItem = application.documentChecklist.find((item) => item.type === documentType)
  if (!checklistItem) return res.status(400).json({ message: 'The document type is not in the checklist' })

  const now = new Date()
  checklistItem.status = 'Uploaded'
  checklistItem.fileName = req.file.originalname
  checklistItem.uploadedAt = now.toISOString()
  checklistItem.uploadedById = actor.id
  application.documents.push({
    type: documentType,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    uploadedAt: now.toISOString(),
    uploadedById: actor.id,
  })

  const from = application.status
  application.version += 1
  application.audit.push(audit(actor, 'uploadDocument', from, application.status))
  res.json(sanitizeForActor(application, actor))
})

router.post('/:id/actions', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return

  const { action, reason = '', version, conditions = [], conditionId } = req.body
  if (!Number.isSafeInteger(version) || version < 1) {
    return res.status(400).json({ message: 'A valid application version is required' })
  }

  const application = applications.find((item) => item._id === req.params.id)
  if (!application) return res.status(404).json({ message: 'Loan application not found' })
  if (application.version !== version) {
    return res.status(409).json({ message: 'The application has changed; reload and retry' })
  }

  const plan = planTransition(application, actor, action, reason, { conditions, conditionId })
  if (!plan.ok) return res.status(plan.status).json({ message: plan.message })

  const from = application.status
  application.status = plan.to === 'same' ? from : plan.to
  if (application.status !== from) application.statusEnteredAt = new Date().toISOString()
  application.version += 1
  if (plan.setVerifiedById) application.verifiedById = plan.setVerifiedById
  if (plan.setUnderwroteById) application.underwroteById = plan.setUnderwroteById
  if (plan.recommendation) {
    application.underwriting = {
      recommendation: plan.recommendation,
      rationale: plan.reason,
      conditions: plan.conditions,
      recommendedById: actor.id,
      recommendedByName: actor.name,
      recommendedAt: new Date().toISOString(),
    }
  }
  if (plan.setClaimedById) {
    application.claimedById = plan.setClaimedById
    application.claimedByName = actor.name
    application.claimedAt = new Date().toISOString()
  }
  if (plan.clearClaimedById) {
    application.claimedById = null
    application.claimedByName = ''
    application.claimedAt = null
  }
  if (plan.approvalRecord) {
    application.approvalRecords.push({
      ...plan.approvalRecord,
      approvedAt: new Date().toISOString(),
    })
  }
  if (plan.clearConditionId) {
    const condition = application.approvalConditions.find((item) => item.id === plan.clearConditionId)
    condition.cleared = true
    condition.clearedById = actor.id
    condition.clearedAt = new Date().toISOString()
  }
  if (plan.setInfoRequestRequest) {
    application.infoRequest = {
      request: plan.setInfoRequestRequest,
      requestedById: actor.id,
      requestedAt: new Date().toISOString(),
      reply: '',
      repliedAt: null,
    }
  }
  if (plan.setInfoRequestReply) {
    application.infoRequest.reply = plan.setInfoRequestReply
    application.infoRequest.repliedAt = new Date().toISOString()
  }
  application.audit.push(audit(actor, action, from, application.status, plan.reason || ''))

  res.json(sanitizeForActor(application, actor))
})

module.exports = router
