const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')

const housingJobRequestSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    homeownerId: { type: String, default: null, ref: 'HousingUser' },
    requesterName: { type: String, required: true, trim: true, maxlength: 120 },
    requesterEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    providerId: { type: String, default: null, ref: 'HousingUser' },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, required: true, enum: ['snow removal', 'landscaping'] },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    serviceAddress: { type: String, required: true, trim: true, maxlength: 240 },
    status: { type: String, required: true, enum: ['pending', 'approved', 'rejected', 'removed'], default: 'pending' },
    createdBy: { type: String, default: null },
    updatedBy: { type: String, default: null },
    lastActionReason: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true, collection: 'housing_job_requests' },
)

housingJobRequestSchema.index({ status: 1, createdAt: -1 })

module.exports = mongoose.model('HousingJobRequest', housingJobRequestSchema)
