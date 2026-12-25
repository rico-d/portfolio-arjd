const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')

const housingUserSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, unique: true },
    passwordHash: { type: String, default: null, select: false },
    role: { type: String, enum: ['homeowner', 'provider', 'admin'], required: true, default: 'homeowner' },
    status: { type: String, enum: ['active', 'suspended', 'removed'], required: true, default: 'active' },
    createdBy: { type: String, default: null },
    updatedBy: { type: String, default: null },
    lastActionReason: { type: String, default: null, maxlength: 500 },
  },
  { timestamps: true, collection: 'housing_users' },
)

module.exports = mongoose.model('HousingUser', housingUserSchema)
