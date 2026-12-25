const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')

const housingListingSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    providerId: { type: String, required: true, ref: 'HousingUser' },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, required: true, enum: ['snow removal', 'landscaping'] },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    serviceArea: { type: String, required: true, trim: true, maxlength: 240 },
    status: { type: String, required: true, enum: ['pending', 'approved', 'rejected', 'removed'], default: 'pending' },
    createdBy: { type: String, default: null },
    updatedBy: { type: String, default: null },
    lastActionReason: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true, collection: 'housing_listings' },
)

housingListingSchema.index({ status: 1, createdAt: -1 })

module.exports = mongoose.model('HousingListing', housingListingSchema)
