export type IntakeDocumentType =
  | 'invoice'
  | 'receipt'
  | 'contract'
  | 'form'
  | 'id'
  | 'payslip'
  | 'other'

export type IntakeSample = {
  id: string
  name: string
  description: string
  documentType: IntakeDocumentType
  fileName: string
  mediaType: string
  fileUrl: string
}

export type IntakeLine = {
  text: string
  confidence: number | null
}

export type IntakePage = {
  pageNumber: number | null
  text: string
  lines: IntakeLine[]
  extractionMode: 'text' | 'ocr'
  confidence: number | null
}

export type IntakeField = {
  label: string
  value: unknown
  originalValue: unknown
  confidence: number | null
  sourcePage: number | null
  sourceText: string
  confirmed: boolean
}

export type IntakeTable = {
  pageNumber: number | null
  headers: string[]
  rows: string[][]
  sourceText: string
}

export type IntakeAnalysis = {
  publicId: string
  fileName: string
  mediaType: string
  sizeBytes: number
  documentType: IntakeDocumentType
  detectedDocumentType: IntakeDocumentType
  documentTypeConfidence: number | null
  pageCount: number | null
  pages: IntakePage[]
  fullText: string
  fields: IntakeField[]
  tables: IntakeTable[]
  fieldsToFind: string[]
  templateId: string
  version: number
  createdAt: string
  updatedAt: string
  expiresAt: string
}

export type IntakeTemplate = {
  _id: string
  name: string
  documentType: IntakeDocumentType
  fields: string[]
  createdAt: string
  updatedAt: string
}

export type SavedIntakeDocument = {
  publicId: string
  analysisId: string
  name: string
  version: number
  format: 'pdf' | 'json' | 'csv'
  contentType: string
  createdAt: string
  expiresAt: string
}

export type IntakeUsage = {
  month: string
  pagesProcessed: number
  documentsProcessed: number
  retentionDays: number
}

export type IntakeAnswer = {
  answer: string
  citation: { page: number } | { location: string } | null
}
