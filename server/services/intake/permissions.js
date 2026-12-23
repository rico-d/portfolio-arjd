const DEMO_INTAKE_USERS = Object.freeze([
  { id: '000000000000000000000001', name: 'Avery Applicant', role: 'Applicant' },
  { id: '000000000000000000000002', name: 'Morgan Officer', role: 'LoanOfficer' },
  { id: '000000000000000000000003', name: 'Uma Underwriter', role: 'Underwriter' },
  { id: '000000000000000000000004', name: 'Casey Approver', role: 'Approver' },
  { id: '000000000000000000000005', name: 'Jordan Approver', role: 'Approver' },
  { id: '000000000000000000000006', name: 'Robin Admin', role: 'Admin' },
])

function resolveIntakeActor(req) {
  const userId = req.header('x-loan-user-id')
  if (!userId) {
    return { ok: false, status: 401, message: 'A demo user is required' }
  }

  const actor = DEMO_INTAKE_USERS.find((user) => user.id === userId)
  if (!actor) {
    return { ok: false, status: 401, message: 'The demo user is not recognized' }
  }

  return { ok: true, actor }
}

function requireIntakeActor(req, res, next) {
  const result = resolveIntakeActor(req)
  if (!result.ok) return res.status(result.status).json({ message: result.message })
  req.intakeActor = result.actor
  next()
}

function resolveIntakeAnalyzer(req) {
  const result = resolveIntakeActor(req)
  if (!result.ok) return result
  if (!['LoanOfficer', 'Admin'].includes(result.actor.role)) {
    return { ok: false, status: 403, message: 'Only a Loan Officer or Admin can analyze documents' }
  }
  return result
}

function requireIntakeAnalyzer(req, res, next) {
  const result = resolveIntakeAnalyzer(req)
  if (!result.ok) return res.status(result.status).json({ message: result.message })
  if (!['LoanOfficer', 'Admin'].includes(result.actor.role)) {
    return res.status(403).json({ message: 'Only a Loan Officer or Admin can analyze documents' })
  }
  req.intakeActor = result.actor
  next()
}

function requireIntakeReportViewer(req, res, next) {
  const result = resolveIntakeActor(req)
  if (!result.ok) return res.status(result.status).json({ message: result.message })
  if (!['LoanOfficer', 'Underwriter', 'Approver', 'Admin'].includes(result.actor.role)) {
    return res.status(403).json({ message: 'The selected role cannot view reports' })
  }
  req.intakeActor = result.actor
  next()
}

module.exports = {
  DEMO_INTAKE_USERS,
  resolveIntakeActor,
  resolveIntakeAnalyzer,
  requireIntakeActor,
  requireIntakeAnalyzer,
  requireIntakeReportViewer,
}
