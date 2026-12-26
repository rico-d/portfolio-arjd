const assert = require('node:assert/strict')
const express = require('express')
const http = require('node:http')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server')
const { before, after, test } = require('node:test')
const { createMathTutorRouter } = require('../routes/mathTutor')
const { hashPassword } = require('../services/housing/passwords')
const { generateQuestion } = require('../domain/mathTutor/content/questions')
const { MathTutorUser, MathTutorSession, MathTutorAssignment, MathTutorAttempt } = require('../models/MathTutor/MathTutor')

let mongo
let server
let base
let teacherToken
let otherTeacherToken
let studentToken
let otherStudentToken
let studentId
let assignmentId
const password = 'example-test-password'

async function request(path, { token, ...options } = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...options.headers },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  return { status: response.status, body: response.status === 204 ? null : await response.json() }
}

before(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri())
  await Promise.all([MathTutorUser.init(), MathTutorSession.init(), MathTutorAssignment.init(), MathTutorAttempt.init()])
  const passwordHash = await hashPassword(password)
  await MathTutorUser.create([
    { _id: 'teacher-a', username: 'teacher-a', name: 'Teacher A', passwordHash, role: 'teacher' },
    { _id: 'teacher-b', username: 'teacher-b', name: 'Teacher B', passwordHash, role: 'teacher' },
    { _id: 'student-b', username: 'student-b', name: 'Student B', passwordHash, role: 'student', teacherId: 'teacher-b' },
  ])
  const app = express()
  app.use(express.json())
  app.use('/api/math-tutor', createMathTutorRouter({ allowEphemeral: true }))
  server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}/api/math-tutor`
})

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()))
  await mongoose.disconnect()
  if (mongo) await mongo.stop()
})

test('authenticated teachers can create only their own students and assignments', async () => {
  const login = async (username) => request('/auth/login', { method: 'POST', body: { username, password } })
  teacherToken = (await login('teacher-a')).body.token
  otherTeacherToken = (await login('teacher-b')).body.token
  otherStudentToken = (await login('student-b')).body.token
  assert.equal((await request('/students')).status, 401)
  const student = await request('/students', { token: teacherToken, method: 'POST', body: { name: 'Student A', username: 'student-a', password } })
  assert.equal(student.status, 201)
  studentId = student.body.id
  studentToken = (await login('student-a')).body.token
  assert.equal((await request('/students', { token: studentToken })).status, 403)
  const date = new Date().toISOString().slice(0, 10)
  const details = { title: 'Algebra', studentIds: [studentId], startDate: date, dueDate: date, helpEnabled: true, subtopicId: 'two-step', difficulty: 'easy', questionCount: 1 }
  assert.equal((await request('/assignments', { token: otherTeacherToken, method: 'POST', body: details })).status, 403)
  const assignment = await request('/assignments', { token: teacherToken, method: 'POST', body: details })
  assert.equal(assignment.status, 201)
  assignmentId = assignment.body.id
  assert.equal((await request('/assignments', { token: otherStudentToken })).body.length, 0)
  assert.equal((await request(`/assignments/${assignmentId}/questions/0`, { token: otherStudentToken })).status, 404)
})

test('the server withholds solutions and grades and scores the assigned student work', async () => {
  const route = `/assignments/${assignmentId}/questions/0`
  const question = await request(route, { token: studentToken })
  assert.equal(question.status, 200)
  assert.deepEqual(Object.keys(question.body.question), ['prompt'])
  assert.equal(JSON.stringify(question.body).includes('finalAnswer'), false)
  assert.equal(JSON.stringify(question.body).includes('"seed"'), false)
  const assignment = await MathTutorAssignment.findById(assignmentId).lean()
  const answer = generateQuestion(assignment.questions[0]).finalAnswer
  const result = await request(`${route}/actions`, { token: studentToken, method: 'POST', body: { action: 'submit', value: answer, verdict: 'incorrect' } })
  assert.equal(result.status, 200)
  assert.equal(result.body.verdict, 'final_correct')
  assert.equal((await request(`${route}/actions`, { token: studentToken, method: 'POST', body: { action: 'submit', value: answer } })).status, 409)
  const reports = await request('/reports', { token: teacherToken })
  assert.equal(reports.body[0].completed, 1)
  assert.equal(reports.body[0].points, 20)
  assert.equal((await request('/reports', { token: studentToken })).status, 403)
  assert.deepEqual((await request('/reports', { token: otherTeacherToken })).body.map((row) => row.id), ['student-b'])
})

test('future assignments remain locked and disabled hints are rejected', async () => {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const future = await request('/assignments', { token: teacherToken, method: 'POST', body: {
    title: 'Later', studentIds: [studentId], startDate: tomorrow, dueDate: tomorrow, helpEnabled: false,
    subtopicId: 'one-step', difficulty: 'easy', questionCount: 1,
  } })
  assert.equal((await request(`/assignments/${future.body.id}/questions/0`, { token: studentToken })).status, 403)
  await MathTutorAssignment.updateOne({ _id: future.body.id }, { $set: { startDate: new Date().toISOString().slice(0, 10) } })
  const route = `/assignments/${future.body.id}/questions/0/actions`
  assert.equal((await request(route, { token: studentToken, method: 'POST', body: { action: 'hint' } })).status, 403)
  const skip = await request(route, { token: studentToken, method: 'POST', body: { action: 'skip' } })
  assert.equal(skip.status, 200)
  assert.equal(skip.body.lines[0].source, 'skipped')
  assert.equal(skip.body.verdict, 'final_correct')
})

test('repeating a question cannot award points twice', async () => {
  const first = await MathTutorAssignment.findById(assignmentId).lean()
  const repeated = await MathTutorAssignment.create({
    teacherId: 'teacher-a', title: 'Repeated', studentIds: [studentId],
    startDate: first.startDate, dueDate: first.dueDate, helpEnabled: true,
    questions: [first.questions[0]],
  })
  const answer = generateQuestion(first.questions[0]).finalAnswer
  const result = await request(`/assignments/${repeated._id}/questions/0/actions`, {
    token: studentToken, method: 'POST', body: { action: 'submit', value: answer },
  })
  assert.equal(result.body.verdict, 'final_correct')
  const report = await request('/reports', { token: teacherToken })
  assert.equal(report.body[0].completed, 3)
  assert.equal(report.body[0].points, 30)
})

test('logout revokes the session', async () => {
  assert.equal((await request('/auth/logout', { token: otherTeacherToken, method: 'POST', body: {} })).status, 204)
  assert.equal((await request('/students', { token: otherTeacherToken })).status, 401)
})
