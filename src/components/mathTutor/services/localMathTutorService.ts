import { LESSONS } from '../content/lessons'
import { generateQuestion, SUBTOPICS } from '../content/questions'
import { SEED_CLASS } from '../content/seedClass'
import { SKILL_ORDER } from '../skills'
import { legacyClaims } from '../points'
import type { StepVerdict } from '../engine/stepChecker'
import type { AdaptiveAttempt, AdaptiveSession, AdaptiveTrack, Assignment, AssignmentWork, CheckIn, CheckInAnswer, PointsClaim, ProgressResult, QuestionRequest, WorkbookLine, WorkbookProgress } from '../types'
import type { MathTutorService } from './MathTutorService'

const STORAGE_KEY = 'math-tutor:workbook'
const VERDICTS: readonly StepVerdict[] = [
  'final_correct', 'on_path', 'valid_off_path', 'no_progress', 'invalid_input', 'incorrect', 'undetermined',
]
const UNAVAILABLE = 'Browser storage is unavailable. Progress will remain in this session only.'
const CORRUPT = 'Saved demo progress is invalid or from an unsupported version. Starting fresh; saving will replace it.'

function emptyProgress(): WorkbookProgress {
  return { version: 5, questions: {}, adaptive: [], assignments: [], checkIns: [], points: [] }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isWorkbookLine(value: unknown): value is WorkbookLine {
  return isRecord(value)
    && typeof value.value === 'string'
    && value.value.length <= 200
    && typeof value.verdict === 'string'
    && VERDICTS.some((verdict) => verdict === value.verdict)
    && (value.source === 'entered' || value.source === 'skipped')
}

function isQuestionMap(value: unknown): value is Record<string, WorkbookLine[]> {
  return isRecord(value) && Object.entries(value).every(([id, lines]) =>
    id.length <= 100 && Array.isArray(lines) && lines.every(isWorkbookLine),
  )
}

function isQuestionRequest(value: unknown): value is QuestionRequest {
  return isRecord(value)
    && SUBTOPICS.some((subtopic) => subtopic.id === value.subtopicId)
    && (value.difficulty === 'easy' || value.difficulty === 'medium' || value.difficulty === 'hard')
    && typeof value.seed === 'number' && Number.isInteger(value.seed)
    && value.seed >= 0 && value.seed <= 0xffffffff
}

function isAdaptiveAttempt(value: unknown): value is AdaptiveAttempt {
  return isRecord(value)
    && isQuestionRequest(value.request)
    && typeof value.hintUsed === 'boolean'
    && Array.isArray(value.lines) && value.lines.every(isWorkbookLine)
}

function isAdaptiveSession(value: unknown): value is AdaptiveSession {
  return isRecord(value)
    && (value.target === 'developing' || value.target === 'proficient' || value.target === 'mastered')
    && (value.startedAt === undefined || (typeof value.startedAt === 'string' && !Number.isNaN(Date.parse(value.startedAt))))
    && Array.isArray(value.attempts) && value.attempts.length <= 15 && value.attempts.every(isAdaptiveAttempt)
}

function isAdaptiveTrack(value: unknown): value is AdaptiveTrack {
  return isRecord(value)
    && typeof value.studentId === 'string' && value.studentId.length > 0 && value.studentId.length <= 100
    && SUBTOPICS.some((subtopic) => subtopic.id === value.subtopicId)
    && Array.isArray(value.sessions) && value.sessions.every(isAdaptiveSession)
    && value.sessions.every((session: AdaptiveSession) =>
      session.attempts.every((attempt) => attempt.request.subtopicId === value.subtopicId),
    )
}

function isSubtopic(value: unknown): boolean {
  return SUBTOPICS.some((subtopic) => subtopic.id === value)
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
}

function isAssignmentWork(value: unknown): value is AssignmentWork {
  return isRecord(value) && typeof value.studentId === 'string'
    && SEED_CLASS.students.some((student) => student.id === value.studentId)
    && isQuestionMap(value.questions) && isRecord(value.sessions)
    && Object.entries(value.sessions).every(([id, session]) =>
      isSubtopic(id) && isAdaptiveSession(session)
      && session.attempts.every((attempt) => attempt.request.subtopicId === id),
    )
}

function isAssignment(value: unknown): value is Assignment {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id || value.id.length > 100
    || typeof value.title !== 'string' || !value.title.trim() || value.title.length > 100
    || (value.mode !== 'custom' && value.mode !== 'adaptive')
    || !Array.isArray(value.studentIds) || value.studentIds.length === 0
    || !value.studentIds.every((id) => SEED_CLASS.students.some((student) => student.id === id))
    || new Set(value.studentIds).size !== value.studentIds.length
    || !isDate(value.startDate) || !isDate(value.dueDate) || value.startDate > value.dueDate
    || typeof value.helpEnabled !== 'boolean'
    || (value.target !== 'developing' && value.target !== 'proficient' && value.target !== 'mastered')
    || !Array.isArray(value.subtopicIds) || !value.subtopicIds.every(isSubtopic)
    || new Set(value.subtopicIds).size !== value.subtopicIds.length
    || !Array.isArray(value.questions) || !value.questions.every(isQuestionRequest)
    || !Array.isArray(value.work) || !value.work.every(isAssignmentWork)) return false
  if (value.mode === 'adaptive' ? value.subtopicIds.length === 0 || value.questions.length !== 0
    : value.questions.length === 0 || value.subtopicIds.length !== 0) return false
  const ids = value.work.map((work: AssignmentWork) => work.studentId)
  const students = value.studentIds
  const subtopics = value.subtopicIds
  const questionIds = value.questions.map((request: QuestionRequest) => `${request.subtopicId}:${request.difficulty}:${request.seed}`)
  return new Set(ids).size === ids.length && ids.every((id: string) => students.includes(id))
    && new Set(questionIds).size === questionIds.length
    && value.work.every((work: AssignmentWork) =>
      Object.keys(work.questions).every((id) => questionIds.includes(id))
      && Object.keys(work.sessions).every((id) => subtopics.includes(id)),
    )
}

function isCheckInAnswer(value: unknown): value is CheckInAnswer {
  return isRecord(value) && isQuestionRequest(value.request)
    && isWorkbookLine(value.line) && value.line.source === 'entered'
    && (value.line.verdict === 'incorrect' || value.line.verdict === 'final_correct')
    && typeof value.answeredAt === 'string' && !Number.isNaN(Date.parse(value.answeredAt))
}

function isCheckIn(value: unknown): value is CheckIn {
  return isRecord(value) && typeof value.id === 'string' && value.id.length > 0 && value.id.length <= 100
    && typeof value.studentId === 'string' && SEED_CLASS.students.some((student) => student.id === value.studentId)
    && typeof value.startedAt === 'string' && !Number.isNaN(Date.parse(value.startedAt))
    && Array.isArray(value.answers) && value.answers.length <= SKILL_ORDER.length
    && value.answers.every((answer, index) => isCheckInAnswer(answer) && answer.request.subtopicId === SKILL_ORDER[index])
}

function isCheckInList(value: unknown): value is CheckIn[] {
  if (!Array.isArray(value) || !value.every(isCheckIn)) return false
  const active = value.filter((checkIn) => checkIn.answers.length < SKILL_ORDER.length)
  return new Set(value.map((checkIn) => checkIn.id)).size === value.length
    && new Set(active.map((checkIn) => checkIn.studentId)).size === active.length
}

function isPointsClaim(value: unknown): value is PointsClaim {
  if (!isRecord(value) || typeof value.studentId !== 'string' || value.studentId.length === 0 || value.studentId.length > 100
    || !isQuestionRequest(value.request)
    || (value.source !== 'practice' && value.source !== 'assignment' && value.source !== 'check-in' && value.source !== 'legacy')
    || (value.completion !== 0 && value.completion !== 6) || (value.accuracy !== 0 && value.accuracy !== 4)
    || (value.onTime !== 0 && value.onTime !== 10)
    || (value.accuracy === 4 && value.completion !== 6)) return false
  if (value.source === 'legacy') return value.earnedAt === null && value.completion === 0 && value.accuracy === 0 && value.onTime === 0
  if (typeof value.earnedAt !== 'string' || Number.isNaN(Date.parse(value.earnedAt))) return false
  if (value.source === 'check-in') return value.completion === 0 && value.accuracy === 0 && value.onTime === 0
  return value.source === 'assignment' || value.onTime === 0
}

function isWorkbookProgress(value: unknown): value is WorkbookProgress {
  return isRecord(value) && value.version === 5 && isQuestionMap(value.questions)
    && Array.isArray(value.adaptive) && value.adaptive.every(isAdaptiveTrack)
    && Array.isArray(value.assignments) && value.assignments.every(isAssignment)
    && new Set(value.assignments.map((assignment: Assignment) => assignment.id)).size === value.assignments.length
    && isCheckInList(value.checkIns)
    && Array.isArray(value.points) && value.points.every(isPointsClaim)
    && new Set(value.points.map((claim: PointsClaim) => JSON.stringify([claim.studentId, claim.request.subtopicId, claim.request.difficulty, claim.request.seed]))).size === value.points.length
}

export function createLocalMathTutorService(
  getStorage: () => Storage = () => window.localStorage,
): MathTutorService {
  let memory = emptyProgress()
  let volatile = false

  const result = (warning?: string): ProgressResult => ({
    progress: structuredClone(memory),
    ...(warning ? { warning } : {}),
  })

  return {
    async getSubtopics() {
      return structuredClone(SUBTOPICS)
    },
    async getLesson(subtopicId) {
      if (!Object.hasOwn(LESSONS, subtopicId)) throw new RangeError('Unknown subtopic')
      return structuredClone(LESSONS[subtopicId])
    },
    async getClass() {
      return structuredClone(SEED_CLASS)
    },
    async getQuestion(request) {
      return generateQuestion(request)
    },
    async loadProgress() {
      if (volatile) return result(UNAVAILABLE)
      let raw: string | null
      try {
        raw = getStorage().getItem(STORAGE_KEY)
      } catch {
        volatile = true
        return result(UNAVAILABLE)
      }
      if (raw === null) {
        memory = emptyProgress()
        return result()
      }
      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        memory = emptyProgress()
        return result(CORRUPT)
      }
      let migrated: WorkbookProgress | null = null
      if (isRecord(parsed) && isQuestionMap(parsed.questions)) {
        if (parsed.version === 1) {
          migrated = { version: 5, questions: parsed.questions, adaptive: [], assignments: [], checkIns: [], points: [] }
        } else if ((parsed.version === 2 || parsed.version === 3 || parsed.version === 4)
          && Array.isArray(parsed.adaptive) && parsed.adaptive.every(isAdaptiveTrack)) {
          if (parsed.version === 2) {
            const data = { adaptive: parsed.adaptive, assignments: [], checkIns: [] }
            migrated = { version: 5, questions: parsed.questions, ...data, points: legacyClaims(data) }
          } else if (Array.isArray(parsed.assignments) && parsed.assignments.every(isAssignment)
            && new Set(parsed.assignments.map((assignment: Assignment) => assignment.id)).size === parsed.assignments.length) {
            const checkIns = parsed.version === 3 ? [] : isCheckInList(parsed.checkIns) ? parsed.checkIns : null
            if (checkIns) {
              const data = { adaptive: parsed.adaptive, assignments: parsed.assignments, checkIns }
              migrated = { version: 5, questions: parsed.questions, ...data, points: legacyClaims(data) }
            }
          }
        }
      }
      if (migrated) {
        memory = structuredClone(migrated)
        try {
          getStorage().setItem(STORAGE_KEY, JSON.stringify(memory))
          return result()
        } catch {
          volatile = true
          return result(UNAVAILABLE)
        }
      }
      if (!isWorkbookProgress(parsed)) {
        memory = emptyProgress()
        return result(CORRUPT)
      }
      memory = structuredClone(parsed)
      return result()
    },
    async saveProgress(progress) {
      if (!isWorkbookProgress(progress)) throw new TypeError('Invalid workbook progress')
      memory = structuredClone(progress)
      try {
        getStorage().setItem(STORAGE_KEY, JSON.stringify(memory))
        volatile = false
        return result()
      } catch {
        volatile = true
        return result(UNAVAILABLE)
      }
    },
    async resetProgress() {
      memory = emptyProgress()
      try {
        getStorage().removeItem(STORAGE_KEY)
        volatile = false
        return result()
      } catch {
        volatile = true
        return result(UNAVAILABLE)
      }
    },
  }
}
