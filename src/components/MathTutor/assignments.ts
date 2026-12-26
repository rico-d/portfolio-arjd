import { calculateMastery, isComplete, sessionStatus } from './engine/mastery'
import type { MasterySession } from './engine/mastery'
import type { AdaptiveSession, Assignment, AssignmentWork, SubtopicId, WorkbookProgress } from './types'

export function today(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function questionKey(request: { subtopicId: string; difficulty: string; seed: number }): string {
  return `${request.subtopicId}:${request.difficulty}:${request.seed}`
}

export function studentSessions(progress: WorkbookProgress, studentId: string, subtopicId: SubtopicId): MasterySession[] {
  const practice = progress.adaptive.find((track) => track.studentId === studentId && track.subtopicId === subtopicId)?.sessions ?? []
  const assigned = progress.assignments.flatMap((assignment) => {
    const session = assignment.work.find((work) => work.studentId === studentId)?.sessions[subtopicId]
    return session ? [session] : []
  })
  const diagnostics: MasterySession[] = progress.checkIns.flatMap((checkIn) =>
    checkIn.studentId !== studentId ? [] : checkIn.answers
      .filter((answer) => answer.request.subtopicId === subtopicId)
      .map((answer) => ({
        target: 'proficient' as const,
        startedAt: answer.answeredAt,
        diagnostic: true,
        attempts: [{ request: answer.request, hintUsed: false, lines: [answer.line] }],
      })),
  )
  return [...practice, ...assigned, ...diagnostics].sort((a, b) => (a.startedAt ?? '').localeCompare(b.startedAt ?? ''))
}

export function nextSeed(progress: WorkbookProgress, studentId: string, subtopicId: SubtopicId): number {
  const seeds = studentSessions(progress, studentId, subtopicId).flatMap((session) =>
    session.attempts.map((attempt) => attempt.request.seed),
  )
  const seed = seeds.reduce((highest, value) => Math.max(highest, value), -1) + 1
  if (seed > 0xffffffff) throw new RangeError('No more question seeds are available.')
  return seed
}

export function adaptiveStatus(progress: WorkbookProgress, studentId: string, subtopicId: SubtopicId, session: AdaptiveSession) {
  const sessions = studentSessions(progress, studentId, subtopicId)
  const index = sessions.indexOf(session)
  const mastery = calculateMastery(index < 0 ? [...sessions, session] : sessions.slice(0, index + 1))
  return sessionStatus(session, mastery)
}

export function assignmentStatus(progress: WorkbookProgress, assignment: Assignment, studentId: string): 'not started' | 'in progress' | 'complete' | 'needs help' {
  const work = assignment.work.find((item) => item.studentId === studentId)
  if (!work) return 'not started'
  if (assignment.mode === 'custom') {
    const completed = assignment.questions.filter((question) =>
      (work.questions[questionKey(question)] ?? []).some((line) => line.verdict === 'final_correct'),
    ).length
    return completed === assignment.questions.length ? 'complete' : 'in progress'
  }
  const statuses = assignment.subtopicIds.map((id) => {
    const session = work.sessions[id]
    return session ? adaptiveStatus(progress, studentId, id, session) : 'in_progress'
  })
  if (statuses.every((status) => status === 'target_met')) return 'complete'
  if (statuses.includes('needs_help')) return 'needs help'
  return 'in progress'
}

export function emptyWork(studentId: string): AssignmentWork {
  return { studentId, questions: {}, sessions: {} }
}

export function completedCount(work: AssignmentWork, assignment: Assignment): number {
  return assignment.mode === 'custom'
    ? assignment.questions.filter((request) => (work.questions[questionKey(request)] ?? []).some((line) => line.verdict === 'final_correct')).length
    : Object.values(work.sessions).flatMap((session) => session?.attempts ?? []).filter(isComplete).length
}
