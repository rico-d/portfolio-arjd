const mongoose = require('mongoose')

const lineSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    confidence: { type: Number, default: null, min: 0, max: 1 },
  },
  { _id: false },
)

const pageSchema = new mongoose.Schema(
  {
    pageNumber: { type: Number, default: null, min: 1 },
    text: { type: String, default: '' },
    lines: { type: [lineSchema], default: [] },
    extractionMode: { type: String, enum: ['text', 'ocr'], required: true },
    confidence: { type: Number, default: null, min: 0, max: 1 },
  },
  { _id: false },
)

const fieldSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    originalValue: { type: mongoose.Schema.Types.Mixed, default: null },
    confidence: { type: Number, default: null, min: 0, max: 1 },
    sourcePage: { type: Number, default: null, min: 1 },
    sourceText: { type: String, default: '', maxlength: 2000 },
    confirmed: { type: Boolean, default: false },
  },
  { _id: false },
)

const tableSchema = new mongoose.Schema(
  {
    pageNumber: { type: Number, default: null, min: 1 },
    headers: { type: [String], default: [] },
    rows: { type: [[String]], default: [] },
    sourceText: { type: String, default: '', maxlength: 10000 },
  },
  { _id: false },
)

const auditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    at: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
)

const documentAnalysisSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true },
    tenantId: { type: String, required: true, immutable: true },
    fileName: { type: String, required: true, maxlength: 255 },
    mediaType: { type: String, required: true, maxlength: 120 },
    sizeBytes: { type: Number, required: true, min: 1 },
    documentType: {
      type: String,
      enum: ['invoice', 'receipt', 'contract', 'form', 'id', 'payslip', 'other'],
      required: true,
    },
    detectedDocumentType: {
      type: String,
      enum: ['invoice', 'receipt', 'contract', 'form', 'id', 'payslip', 'other'],
      required: true,
    },
    documentTypeConfidence: { type: Number, default: null, min: 0, max: 1 },
    pageCount: { type: Number, default: null, min: 1 },
    pages: { type: [pageSchema], default: [] },
    fullText: { type: String, default: '', maxlength: 500000 },
    fields: { type: [fieldSchema], default: [] },
    tables: { type: [tableSchema], default: [] },
    fieldsToFind: { type: [String], default: [] },
    templateId: { type: String, default: '' },
    version: { type: Number, default: 1, min: 1 },
    reportVersionCounter: { type: Number, default: 0, min: 0 },
    audit: { type: [auditEntrySchema], default: [] },
    createdAt: { type: Date, required: true, default: Date.now },
    updatedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { versionKey: false },
)

documentAnalysisSchema.index({ tenantId: 1, publicId: 1 }, { unique: true })
documentAnalysisSchema.index({ tenantId: 1, createdAt: -1 })

module.exports = mongoose.model('DocumentAnalysis', documentAnalysisSchema)
