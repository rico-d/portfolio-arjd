const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  username: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['teacher', 'student'], required: true },
  teacherId: { type: String, default: null, index: true },
}, { collection: 'math_tutor_users', timestamps: true })

const sessionSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  userId: { type: String, required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
}, { collection: 'math_tutor_sessions' })
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const questionSchema = new mongoose.Schema({
  subtopicId: { type: String, required: true },
  difficulty: { type: String, required: true },
  seed: { type: Number, required: true },
}, { _id: false })

const assignmentSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  teacherId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  studentIds: [{ type: String, required: true }],
  startDate: { type: String, required: true },
  dueDate: { type: String, required: true },
  helpEnabled: { type: Boolean, required: true },
  questions: { type: [questionSchema], required: true },
}, { collection: 'math_tutor_assignments', timestamps: true })

const lineSchema = new mongoose.Schema({
  value: { type: String, required: true },
  verdict: { type: String, required: true },
  source: { type: String, enum: ['entered', 'skipped'], required: true },
}, { _id: false })

const attemptSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  assignmentId: { type: String, required: true },
  studentId: { type: String, required: true },
  questionIndex: { type: Number, required: true },
  lines: { type: [lineSchema], default: [] },
  hintUsed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
}, { collection: 'math_tutor_attempts', timestamps: true, optimisticConcurrency: true })
attemptSchema.index({ assignmentId: 1, studentId: 1, questionIndex: 1 }, { unique: true })

module.exports = {
  MathTutorUser: mongoose.model('MathTutorUser', userSchema),
  MathTutorSession: mongoose.model('MathTutorSession', sessionSchema),
  MathTutorAssignment: mongoose.model('MathTutorAssignment', assignmentSchema),
  MathTutorAttempt: mongoose.model('MathTutorAttempt', attemptSchema),
}
