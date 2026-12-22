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
}

export type IntakeApplication = {
  fullName: string
  employer: string
  declaredMonthlyIncome: number
  declaredMonthlyDebtPayments: number
  requestedAmount: number
  termMonths: number
}

export type IntakeCase = {
  publicId: string
  status: 'draft' | 'confirmed'
  application: IntakeApplication
  extracted: Record<string, ExtractedField>
  flags: Array<{ code: string; severity: string; message: string }>
  audit: Array<{ at: string; actor: string; action: string; model: string; promptVersion: string; changes: unknown }>
  createdAt: string
}
