const express = require('express')
const { planTransition, calculateDtiBasisPoints } = require('../domain/loanWorkflow')

const router = express.Router()

const DEMO_USERS = Object.freeze([
  { id: '000000000000000000000001', name: 'Avery Applicant', role: 'Applicant' },
  { id: '000000000000000000000002', name: 'Morgan Officer', role: 'LoanOfficer' },
  { id: '000000000000000000000003', name: 'Uma Underwriter', role: 'Underwriter' },
  { id: '000000000000000000000004', name: 'Casey Approver', role: 'Approver' },
  { id: '000000000000000000000005', name: 'Robin Admin', role: 'Admin' },
])

const applicant = DEMO_USERS[0]
const officer = DEMO_USERS[1]
const underwriter = DEMO_USERS[2]
const approver = DEMO_USERS[3]

function audit(actor, action, from, to, reason = '') {
  return {
    actorId: actor.id,
    actorName: actor.name,
    role: actor.role,
    action,
    from,
    to,
    reason,
    at: new Date('2026-01-01T12:00:00.000Z').toISOString(),
  }
}

function seededApplication(index, status, purpose, amountMinor, termMonths, grossMinor, debtsMinor, paymentMinor) {
  const dtiBasisPoints = Math.round(((debtsMinor + paymentMinor) * 10000) / grossMinor)
  const entries = [audit(applicant, 'create', 'Draft', 'Draft')]

  if (status !== 'Draft') entries.push(audit(applicant, 'submit', 'Draft', 'Submitted'))
  if (['UnderReview', 'PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)) {
    entries.push(audit(officer, 'verifyDocuments', 'Submitted', 'UnderReview'))
  }
  if (['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status)) {
    entries.push(audit(underwriter, 'recommendApprove', 'UnderReview', 'PendingApproval'))
  }
  if (['Approved', 'Disbursed'].includes(status)) {
    entries.push(audit(approver, 'approve', 'PendingApproval', 'Approved'))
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
    newMonthlyPaymentMinor: paymentMinor,
    dtiBasisPoints,
    riskFlag: dtiBasisPoints > 4000,
    status,
    version: entries.length + 1,
    createdById: applicant.id,
    verifiedById: ['UnderReview', 'PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status) ? officer.id : null,
    underwroteById: ['PendingApproval', 'Approved', 'Declined', 'Disbursed'].includes(status) ? underwriter.id : null,
    audit: entries,
    createdAt: new Date('2026-01-01T12:00:00.000Z').toISOString(),
  }
}

const applications = [
  seededApplication(1, 'Draft', 'Home renovation', 2500000, 36, 800000, 120000, 70000),
  seededApplication(2, 'Submitted', 'Small business inventory', 1800000, 24, 650000, 90000, 90000),
  seededApplication(3, 'UnderReview', 'Vehicle purchase', 3000000, 48, 900000, 180000, 130000),
  seededApplication(4, 'PendingApproval', 'Education financing', 1200000, 24, 600000, 70000, 45000),
  seededApplication(5, 'Approved', 'Medical expenses', 1500000, 18, 1000000, 90000, 60000),
  seededApplication(6, 'Declined', 'Debt consolidation', 2200000, 36, 550000, 220000, 80000),
  seededApplication(7, 'Disbursed', 'Equipment purchase', 4500000, 60, 1500000, 200000, 180000),
]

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

router.get('/', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return

  const visible = actor.role === 'Applicant'
    ? applications.filter((item) => item.ownerId === actor.id)
    : applications
  res.json(visible)
})

router.get('/:id', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return

  const application = applications.find((item) => item._id === req.params.id)
  if (!application) return res.status(404).json({ message: 'Loan application not found' })
  if (actor.role === 'Applicant' && application.ownerId !== actor.id) {
    return res.status(403).json({ message: 'Applicants can only view their own applications' })
  }
  res.json(application)
})

router.post('/', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return
  if (actor.role !== 'Applicant') return res.status(403).json({ message: 'Only an Applicant can create applications' })

  const {
    applicantName, purpose, amountMinor, termMonths,
    grossMonthlyIncomeMinor, monthlyDebtsMinor, newMonthlyPaymentMinor,
  } = req.body

  if (!applicantName?.trim()) return res.status(400).json({ message: 'Applicant name is required' })
  if (!purpose?.trim()) return res.status(400).json({ message: 'Loan purpose is required' })

  const fields = [amountMinor, termMonths, grossMonthlyIncomeMinor, monthlyDebtsMinor, newMonthlyPaymentMinor]
  if (fields.some((value) => !Number.isSafeInteger(value) || value < 0)) {
    return res.status(400).json({ message: 'Money and term fields must be safe non-negative integer values' })
  }
  if (amountMinor < 1 || termMonths < 1 || grossMonthlyIncomeMinor < 1) {
    return res.status(400).json({ message: 'Amount, term, and gross income must be positive' })
  }

  const dtiBasisPoints = calculateDtiBasisPoints(grossMonthlyIncomeMinor, monthlyDebtsMinor, newMonthlyPaymentMinor)
  if (dtiBasisPoints === null) return res.status(400).json({ message: 'Invalid DTI values' })

  const now = new Date()
  const application = {
    _id: `20000000000000000000000${applications.length + 1}`,
    reference: `LN-DEMO-${String(applications.length + 1).padStart(4, '0')}`,
    ownerId: actor.id,
    ownerName: actor.name,
    applicantName: applicantName.trim(),
    purpose: purpose.trim(),
    amountMinor,
    termMonths,
    grossMonthlyIncomeMinor,
    monthlyDebtsMinor,
    newMonthlyPaymentMinor,
    dtiBasisPoints,
    riskFlag: dtiBasisPoints > 4000,
    status: 'Draft',
    version: 1,
    createdById: actor.id,
    verifiedById: null,
    underwroteById: null,
    audit: [audit(actor, 'create', 'Draft', 'Draft')],
    createdAt: now.toISOString(),
  }
  applications.unshift(application)
  res.status(201).json(application)
})

router.post('/:id/actions', (req, res) => {
  const actor = resolveActor(req, res)
  if (!actor) return

  const { action, reason = '', version } = req.body
  if (!Number.isSafeInteger(version) || version < 1) {
    return res.status(400).json({ message: 'A valid application version is required' })
  }

  const application = applications.find((item) => item._id === req.params.id)
  if (!application) return res.status(404).json({ message: 'Loan application not found' })
  if (application.version !== version) {
    return res.status(409).json({ message: 'The application has changed; reload and retry' })
  }

  const plan = planTransition(application, actor, action, reason)
  if (!plan.ok) return res.status(plan.status).json({ message: plan.message })

  const from = application.status
  application.status = plan.to
  application.version += 1
  if (plan.setVerifiedById) application.verifiedById = plan.setVerifiedById
  if (plan.setUnderwroteById) application.underwroteById = plan.setUnderwroteById
  application.audit.push(audit(actor, action, from, plan.to, plan.reason || ''))

  res.json(application)
})

module.exports = router
