export type IntakeSample = {
  id: 'clean' | 'income-mismatch' | 'name-mismatch'
  name: string
  description: string
  fixtureUrl?: string
}

export type ExtractedField = {
  value: unknown
  originalValue: unknown
  confidence: number
  sourceDoc: string
  evidence: string
  sourceFileName?: string
  sourcePage?: number
  sourceSearchText?: string
}

export type IntakeFinding = {
  code: string
  severity: 'warning' | 'blocked'
  title: string
  message: string
  field: string
  details: Record<string, unknown>
  resolution?: {
    status: 'Open' | 'Resolved' | 'Overridden'
    reason: string
    resolvedByName: string
    role: string
    at: string
  }
}

export type IntakeComparison = {
  field: 'name' | 'employer' | 'income'
  label: string
  declared: unknown
  extracted: unknown
  status: 'match' | 'mismatch' | 'missing'
}

export type IntakeSummary = {
  status: 'Clear' | 'Needs review' | 'Blocked'
  findingCount: number
  overallConfidence: number
}

export type IntakeApplication = {
  fullName: string
  employer: string
  declaredMonthlyIncome: number
  declaredMonthlyDebtPayments: number
  requestedAmount: number
  termMonths: number
}

export type IntakeWorkflowStatus =
  | 'Draft'
  | 'Submitted'
  | 'InReview'
  | 'Underwriting'
  | 'PendingApproval'
  | 'Approved'
  | 'Rejected'
  | 'ReturnedForInfo'

export type IntakeAuditEntry = {
  at: string
  actor: string
  actorId?: string
  actorName?: string
  role?: string
  action: string
  from?: string
  to?: string
  reason?: string
  model: string
  promptVersion: string
  changes: unknown
}

export type IntakeCase = {
  publicId: string
  status: IntakeWorkflowStatus | 'draft' | 'confirmed'
  ownerId?: string
  ownerName?: string
  createdById?: string
  processedById?: string
  underwroteById?: string
  version?: number
  application: IntakeApplication
  extracted?: Record<string, ExtractedField>
  summary?: IntakeSummary
  findings?: IntakeFinding[]
  comparisons?: IntakeComparison[]
  ruleVersion: string
  flags: Array<{ code: string; severity: string; message: string }>
  audit: IntakeAuditEntry[]
  requestedItems?: string[]
  documentChecklist?: Array<{ key: string; label: string; required: boolean; complete: boolean }>
  infoRequest?: {
    requestedItems: string[]
    request: string
    reply: string
    requestedAt: string
    repliedAt: string | null
  } | null
  underwriting?: {
    recommendation: '' | 'Approve' | 'Decline' | 'ApproveWithConditions'
    rationale: string
    conditions: string[]
    recommendedByName: string
    recommendedAt: string
  }
  approvalRecords?: Array<{
    approverName: string
    decision: 'Approved' | 'Rejected'
    comment: string
    signatureConfirmed: boolean
    at: string
  }>
  packageDocuments?: Array<{
    fileName: string
    documentType: 'payslip' | 'identity' | 'bank_statement'
    hash: string
    size: number
    uploadedAt: string
  }>
  createdAt: string
}

export type IntakeDocument = {
  publicId: string
  applicationId: string
  type: 'report'
  name: string
  version: number
  creator: {
    id: string
    name: string
    role: string
  }
  sourceFileName: string
  ruleVersion: string
  createdAt: string
}

export type IntakeUser = {
  id: string
  name: string
  role: 'Applicant' | 'LoanOfficer' | 'Underwriter' | 'Approver' | 'Admin'
}

export type IntakeSettings = {
  incomeMismatchThreshold: number
  stalePayPeriodDays: number
  minimumConfidence: number
  dtiThreshold: number
  annualInterestRate: number
  ruleVersion: string
}

export type IntakeAuditCase = {
  publicId: string
  audit: IntakeAuditEntry[]
}
