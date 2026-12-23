const mongoose = require('mongoose')

const creatorSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    role: { type: String, required: true },
  },
  { _id: false }
)

const intakeDocumentSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, unique: true },
    applicationId: { type: String, required: true, index: true },
    type: { type: String, enum: ['report'], required: true },
    name: { type: String, required: true },
    version: { type: Number, required: true, min: 1 },
    creator: { type: creatorSchema, required: true },
    sourceFileName: { type: String, required: true },
    ruleVersion: { type: String, required: true },
    pdfBuffer: { type: Buffer, required: true, select: false },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false }
)

intakeDocumentSchema.index({ applicationId: 1, version: 1 }, { unique: true })

module.exports = mongoose.model('IntakeDocument', intakeDocumentSchema)
