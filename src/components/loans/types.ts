export type LoanRole = 'Applicant' | 'LoanOfficer' | 'Underwriter' | 'Approver' | 'Admin'

export interface LoanUser {
  id: string
  name: string
  role: LoanRole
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
}

export type LoanStatus =
  | 'Draft'
  | 'Submitted'
  | 'UnderReview'
  | 'PendingApproval'
  | 'Approved'
  | 'Declined'
  | 'Disbursed'
  | 'Withdrawn'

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
  newMonthlyPaymentMinor: number
  dtiBasisPoints: number
  riskFlag: boolean
  status: LoanStatus
  version: number
  createdById: string
  verifiedById: string | null
  underwroteById: string | null
  audit: LoanAudit[]
  createdAt: string
}

export interface CreateLoanPayload {
  applicantName: string
  purpose: string
  amountMinor: number
  termMonths: number
  grossMonthlyIncomeMinor: number
  monthlyDebtsMinor: number
  newMonthlyPaymentMinor: number
}
