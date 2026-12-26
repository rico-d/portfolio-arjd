const crypto = require('node:crypto')
const express = require('express')
const mongoose = require('mongoose')
const { rateLimit } = require('express-rate-limit')
const { generateQuestion, SUBTOPICS } = require('../domain/mathTutor/content/questions')
const { checkStep } = require('../domain/mathTutor/engine/stepChecker')
const { hashPassword, verifyPassword } = require('../services/housing/passwords')
const { MathTutorUser, MathTutorSession, MathTutorAssignment, MathTutorAttempt } = require('../models/MathTutor/MathTutor')

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex')
const day = () => new Date().toISOString().slice(0, 10)
const error = (status, message) => Object.assign(new Error(message), { status })

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
}

function username(value) {
  if (typeof value !== 'string' || !/^[a-z0-9._-]{3,48}$/i.test(value)) throw error(400, 'Username must contain 3-48 letters, numbers, dots, underscores or hyphens.')
  return value.toLowerCase()
}

function safeUser(user) {
  return { id: String(user._id), name: user.name, username: user.username, role: user.role }
}

function publicAssignment(assignment, role) {
  return {
    id: String(assignment._id),
    title: assignment.title,
    startDate: assignment.startDate,
    dueDate: assignment.dueDate,
    helpEnabled: assignment.helpEnabled,
    questionCount: assignment.questions.length,
    ...(role === 'teacher' ? { studentIds: assignment.studentIds } : {}),
  }
}

function reportRows(students, assignments, attempts) {
  const assignmentById = new Map(assignments.map((item) => [String(item._id), item]))
  const seen = new Set()
  const scores = new Map(students.map((student) => [String(student._id), { completed: 0, points: 0 }]))
  const ordered = attempts.filter((attempt) => attempt.completedAt).sort((a, b) =>
    a.completedAt - b.completedAt || String(a._id).localeCompare(String(b._id)))
  for (const attempt of ordered) {
    const assignment = assignmentById.get(attempt.assignmentId)
    const question = assignment?.questions[attempt.questionIndex]
    const score = scores.get(attempt.studentId)
    if (!assignment || !question || !score) continue
    score.completed++
    const key = JSON.stringify([attempt.studentId, question.subtopicId, question.difficulty, question.seed])
    if (seen.has(key)) continue
    seen.add(key)
    const skipped = attempt.lines.some((line) => line.source === 'skipped')
    const incorrect = attempt.lines.some((line) => line.verdict === 'incorrect')
    score.points += (skipped ? 0 : 6) + (skipped || incorrect ? 0 : 4)
      + (attempt.completedAt.toISOString().slice(0, 10) <= assignment.dueDate ? 10 : 0)
  }
  return students.map((student) => ({ ...safeUser(student), ...scores.get(String(student._id)) }))
}

function createMathTutorRouter({ allowEphemeral = false } = {}) {
  const router = express.Router()
  const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false })

  router.use((req, _res, next) => {
    if ((!allowEphemeral && !(process.env.MONGO_URI || process.env.MONGODB_URI)) || mongoose.connection.readyState !== 1) {
      return next(error(503, 'Persistent Math Tutor storage is unavailable.'))
    }
    return next()
  })

  router.post('/auth/login', loginLimiter, asyncRoute(async (req, res) => {
    const input = username(req.body?.username)
    const password = req.body?.password
    const user = await MathTutorUser.findOne({ username: input }).select('+passwordHash').lean()
    if (!await verifyPassword(password, user?.passwordHash) || !user) throw error(401, 'Username or password is incorrect.')
    const token = crypto.randomBytes(32).toString('base64url')
    await MathTutorSession.create({ userId: user._id, tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000) })
    res.json({ token, user: safeUser(user) })
  }))

  router.use(asyncRoute(async (req, _res, next) => {
    const match = (req.get('authorization') || '').match(/^Bearer ([A-Za-z0-9_-]{43})$/i)
    if (!match) throw error(401, 'Sign in to continue.')
    const hash = tokenHash(match[1])
    const session = await MathTutorSession.findOne({ tokenHash: hash, expiresAt: { $gt: new Date() } }).lean()
    const user = session && await MathTutorUser.findById(session.userId).lean()
    if (!user) throw error(401, 'Your session has expired.')
    req.mathTutorUser = user
    req.mathTutorTokenHash = hash
    next()
  }))

  const requireRole = (role) => (req, _res, next) => {
    if (req.mathTutorUser.role !== role) return next(error(403, 'You do not have access to this action.'))
    return next()
  }

  router.get('/auth/me', (req, res) => res.json({ user: safeUser(req.mathTutorUser) }))
  router.post('/auth/logout', asyncRoute(async (req, res) => {
    await MathTutorSession.deleteOne({ tokenHash: req.mathTutorTokenHash })
    res.status(204).end()
  }))

  router.get('/students', requireRole('teacher'), asyncRoute(async (req, res) => {
    const students = await MathTutorUser.find({ teacherId: req.mathTutorUser._id, role: 'student' }).sort({ name: 1 }).lean()
    res.json(students.map(safeUser))
  }))

  router.post('/students', requireRole('teacher'), asyncRoute(async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    const login = username(req.body?.username)
    const password = req.body?.password
    if (!name || name.length > 120 || typeof password !== 'string' || password.length < 12 || password.length > 128) {
      throw error(400, 'Enter a name and a password of 12-128 characters.')
    }
    const passwordHash = await hashPassword(password)
    const student = await MathTutorUser.create({ name, username: login, passwordHash, role: 'student', teacherId: req.mathTutorUser._id })
    res.status(201).json(safeUser(student))
  }))

  router.get('/assignments', asyncRoute(async (req, res) => {
    const user = req.mathTutorUser
    const filter = user.role === 'teacher' ? { teacherId: user._id } : { studentIds: user._id }
    const assignments = await MathTutorAssignment.find(filter).sort({ createdAt: -1 }).lean()
    res.json(assignments.map((item) => publicAssignment(item, user.role)))
  }))

  router.post('/assignments', requireRole('teacher'), asyncRoute(async (req, res) => {
    const { title, studentIds, startDate, dueDate, helpEnabled, subtopicId, difficulty, questionCount } = req.body || {}
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 100
      || !Array.isArray(studentIds) || !studentIds.length || studentIds.length > 100
      || !studentIds.every((id) => typeof id === 'string') || new Set(studentIds).size !== studentIds.length
      || !validDate(startDate) || !validDate(dueDate) || startDate > dueDate || typeof helpEnabled !== 'boolean'
      || !SUBTOPICS.some((topic) => topic.id === subtopicId) || !['easy', 'medium', 'hard'].includes(difficulty)
      || !Number.isInteger(questionCount) || questionCount < 1 || questionCount > 20) {
      throw error(400, 'Enter valid assignment details, students, dates and 1-20 questions.')
    }
    const count = await MathTutorUser.countDocuments({ _id: { $in: studentIds }, teacherId: req.mathTutorUser._id, role: 'student' })
    if (count !== studentIds.length) throw error(403, 'Students must belong to your class.')
    const questions = Array.from({ length: questionCount }, () => ({ subtopicId, difficulty, seed: crypto.randomInt(0, 2 ** 32) }))
    const assignment = await MathTutorAssignment.create({ title: title.trim(), teacherId: req.mathTutorUser._id, studentIds, startDate, dueDate, helpEnabled, questions })
    res.status(201).json(publicAssignment(assignment, 'teacher'))
  }))

  async function studentQuestion(req) {
    if (!/^(0|[1-9]\d*)$/.test(req.params.index)) throw error(404, 'Question not found.')
    const index = Number(req.params.index)
    const assignment = await MathTutorAssignment.findOne({ _id: req.params.id, studentIds: req.mathTutorUser._id }).lean()
    if (!assignment || !Number.isSafeInteger(index) || index >= assignment.questions.length) throw error(404, 'Question not found.')
    if (assignment.startDate > day()) throw error(403, 'This assignment has not started yet.')
    return { assignment, index, question: generateQuestion(assignment.questions[index]) }
  }

  router.get('/assignments/:id/questions/:index', requireRole('student'), asyncRoute(async (req, res) => {
    const { assignment, index, question } = await studentQuestion(req)
    const attempt = await MathTutorAttempt.findOne({ assignmentId: assignment._id, studentId: req.mathTutorUser._id, questionIndex: index }).lean()
    res.json({ assignment: publicAssignment(assignment, 'student'), question: { prompt: question.prompt }, lines: attempt?.lines || [] })
  }))

  router.post('/assignments/:id/questions/:index/actions', requireRole('student'), asyncRoute(async (req, res) => {
    const { assignment, index, question } = await studentQuestion(req)
    const { action, value } = req.body || {}
    if (!['submit', 'hint', 'skip'].includes(action)) throw error(400, 'Unknown question action.')
    if (action === 'submit' && (typeof value !== 'string' || value.length > 200)) throw error(400, 'Enter a working line of at most 200 characters.')
    if (action === 'hint' && !assignment.helpEnabled) throw error(403, 'Hints are disabled for this assignment.')
    const filter = { assignmentId: assignment._id, studentId: req.mathTutorUser._id, questionIndex: index }
    const attempt = await MathTutorAttempt.findOneAndUpdate(filter, { $setOnInsert: filter }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
    if (attempt.completedAt) throw error(409, 'This question is already complete.')
    if (attempt.lines.length >= 100) throw error(409, 'This question has reached its working-line limit.')
    const accepted = attempt.lines.filter((line) => ['on_path', 'valid_off_path', 'final_correct'].includes(line.verdict)).map((line) => line.value)
    const path = question.steps.map((step) => step.line)
    const position = accepted.reduce((max, line) => Math.max(max, path.findIndex((step) => step.replace(/\s/g, '') === line.replace(/\s/g, ''))), -1)
    const next = question.steps[position + 1]
    if ((action === 'hint' || action === 'skip') && !next) throw error(409, 'No further step is available.')
    if (action === 'hint') {
      attempt.hintUsed = true
      await attempt.save()
      return res.json({ hint: next.hint, lines: attempt.lines })
    }
    const line = action === 'skip' ? next.line : value
    const verdict = checkStep({ question: question.prompt, line, previousLines: accepted, solutionPath: path, finalAnswer: question.finalAnswer })
    if (line.length === 0) return res.json({ verdict, lines: attempt.lines })
    attempt.lines.push({ value: line, verdict, source: action === 'skip' ? 'skipped' : 'entered' })
    if (verdict === 'final_correct') attempt.completedAt = new Date()
    await attempt.save()
    return res.json({ verdict, lines: attempt.lines })
  }))

  router.get('/reports', requireRole('teacher'), asyncRoute(async (req, res) => {
    const students = await MathTutorUser.find({ teacherId: req.mathTutorUser._id, role: 'student' }).sort({ name: 1 }).lean()
    const assignments = await MathTutorAssignment.find({ teacherId: req.mathTutorUser._id }).lean()
    const attempts = await MathTutorAttempt.find({ assignmentId: { $in: assignments.map((item) => item._id) } }).lean()
    res.json(reportRows(students, assignments, attempts))
  }))

  router.use((err, _req, res, next) => {
    if (res.headersSent) return next(err)
    if (err.name === 'VersionError' || err.code === 11000) return res.status(409).json({ error: 'The record changed or already exists. Please retry.' })
    if (err.status) return res.status(err.status).json({ error: err.message })
    console.error('Math Tutor request failed:', err)
    return res.status(500).json({ error: 'The Math Tutor request could not be completed.' })
  })
  return router
}

module.exports = { createMathTutorRouter }
