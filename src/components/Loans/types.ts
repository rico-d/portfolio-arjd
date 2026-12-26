export type LoanRole = 'Applicant' | 'LoanOfficer' | 'Underwriter' | 'Approver' | 'Admin'

export interface LoanUser {
  id: string
  name: string
  role: LoanRole
  approvalLimitMinor?: number
}

export interface LoanAudit {
  actorId: string
  actorName: string
  role: LoanRole
  action: string
  from: string
  to: string
  reason: string
  at: string
  changes?: string[]
}

export type LoanStatus =
  | 'Draft'
  | 'Submitted'
  | 'UnderReview'
  | 'InfoRequested'
  | 'PendingApproval'
  | 'Approved'
  | 'Declined'
  | 'Disbursed'
  | 'Withdrawn'

export interface LoanInfoRequest {
  request: string
  requestedById: string
  requestedAt: string
  reply: string
  repliedAt: string | null
}

export interface LoanDocumentChecklistItem {
  type: 'identity' | 'income' | 'debt'
  label: string
  required: boolean
  status: 'Missing' | 'Uploaded'
  fileName: string
  uploadedAt: string | null
  uploadedById: string | null
}

export interface LoanDocument {
  type: 'identity' | 'income' | 'debt'
  fileName: string
  mimeType: string
  size: number
  uploadedAt: string
  uploadedById: string
}

export interface LoanInternalNote {
  actorId: string
  actorName: string
  role: LoanRole
  note: string
  at: string
}

export interface LoanCompletenessChecklistItem {
  key: 'identity' | 'income' | 'debt' | 'purpose'
  label: string
  required: boolean
  complete: boolean
}

export interface LoanRiskFlag {
  code: string
  label: string
  rule: string
}

export interface LoanRiskAssessment {
  dtiBasisPoints: number
  dtiBreakdown: {
    grossMonthlyIncomeMinor: number
    monthlyDebtsMinor: number
    newMonthlyPaymentMinor: number
    totalMonthlyObligationMinor: number
  }
  loanToIncomeBasisPoints: number
  flags: LoanRiskFlag[]
}

export interface LoanUnderwriting {
  recommendation: 'Approve' | 'Decline' | 'ApproveWithConditions'
  rationale: string
  conditions: string[]
  recommendedById: string
  recommendedByName: string
  recommendedAt: string
}

export interface LoanApprovalRecord {
  approverId: string
  approverName: string
  approvalLimitMinor: number
  approvedAt: string
}

export interface LoanApprovalCondition {
  id: string
  text: string
  cleared: boolean
  clearedById: string | null
  clearedAt: string | null
}

export interface LoanApplication {
  _id: string
  reference: string
  ownerId: string
  ownerName: string
  applicantName: string
  purpose: string
  amountMinor: number
  termMonths: number
  grossMonthlyIncomeMinor: number
  monthlyDebtsMinor: number
  monthlyDebtsEnteredById: string | null
  newMonthlyPaymentMinor: number
  dtiBasisPoints: number
  riskFlag: boolean
  riskAssessment: LoanRiskAssessment
  underwriting: LoanUnderwriting | null
  status: LoanStatus
  version: number
  createdById: string
  verifiedById: string | null
  underwroteById: string | null
  claimedById: string | null
  claimedByName: string
  claimedAt: string | null
  statusEnteredAt: string
  infoRequest: LoanInfoRequest | null
  documentChecklist: LoanDocumentChecklistItem[]
  documents: LoanDocument[]
  completenessChecklist: LoanCompletenessChecklistItem[]
  approvalRecords: LoanApprovalRecord[]
  approvalConditions: LoanApprovalCondition[]
  internalNotes?: LoanInternalNote[]
  audit: LoanAudit[]
  createdAt: string
}

export interface CreateLoanPayload {
  applicantName: string
  purpose: string
  amountMinor: number
  termMonths: number
  grossMonthlyIncomeMinor: number
}

export type UpdateLoanPayload = CreateLoanPayload

export interface LoanSettings {
  annualRateBasisPoints: number
  dtiThresholdBasisPoints: number
  amountMinorMin: number
  amountMinorMax: number
  totalAvailableFundsMinor: number
  termMonthsMin: number
  termMonthsMax: number
  approvalLimits: Record<string, number>
}

export interface LoanConfig extends LoanSettings {
  version: number
}

export interface LoanSettingsResponse {
  settings: LoanSettings
  version: number
  audit: LoanAudit[]
  users: LoanUser[]
}

export type LoanSettingsPayload = LoanSettings

export interface LoanDashboard {
  countByStatus: Record<LoanStatus, number>
  averageMinutesByStatus: Record<LoanStatus, number>
  overdueCount: number
  overdueApplicationIds: string[]
  approvalRate: number
}
