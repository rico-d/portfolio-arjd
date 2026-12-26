import { questionKey, today } from './assignments'
import type { PointsClaim, QuestionRequest, WorkbookLine, WorkbookProgress } from './types'

type HistoricalProgress = Pick<WorkbookProgress, 'adaptive' | 'assignments' | 'checkIns'>

function hasClaim(claims: readonly PointsClaim[], studentId: string, request: QuestionRequest): boolean {
  return claims.some((claim) => claim.studentId === studentId && questionKey(claim.request) === questionKey(request))
}

export function legacyClaims(progress: HistoricalProgress): PointsClaim[] {
  const claims: PointsClaim[] = []
  const add = (studentId: string, request: QuestionRequest) => {
    if (!hasClaim(claims, studentId, request)) claims.push({ studentId, request, earnedAt: null, source: 'legacy', completion: 0, accuracy: 0, onTime: 0 })
  }
  for (const track of progress.adaptive) {
    for (const session of track.sessions) for (const attempt of session.attempts) {
      if (attempt.lines.some((line) => line.verdict === 'final_correct')) add(track.studentId, attempt.request)
    }
  }
  for (const assignment of progress.assignments) for (const work of assignment.work) {
    for (const request of assignment.questions) {
      if ((work.questions[questionKey(request)] ?? []).some((line) => line.verdict === 'final_correct')) add(work.studentId, request)
    }
    for (const session of Object.values(work.sessions)) for (const attempt of session?.attempts ?? []) {
      if (attempt.lines.some((line) => line.verdict === 'final_correct')) add(work.studentId, attempt.request)
    }
  }
  for (const checkIn of progress.checkIns) for (const answer of checkIn.answers) add(checkIn.studentId, answer.request)
  return claims
}

export function claimCompletion(
  progress: WorkbookProgress,
  studentId: string,
  request: QuestionRequest,
  lines: readonly WorkbookLine[],
  source: 'practice' | 'assignment',
  dueDate?: string,
  now = new Date(),
): WorkbookProgress {
  if (!lines.some((line) => line.verdict === 'final_correct')) throw new Error('Cannot award an incomplete question.')
  if (source === 'assignment' && !dueDate) throw new Error('An assignment due date is required for points.')
  if (hasClaim(progress.points, studentId, request)) return progress
  const skipped = lines.some((line) => line.source === 'skipped')
  const incorrect = lines.some((line) => line.verdict === 'incorrect')
  const claim: PointsClaim = {
    studentId, request, earnedAt: now.toISOString(), source,
    completion: skipped ? 0 : 6,
    accuracy: skipped || incorrect ? 0 : 4,
    onTime: source === 'assignment' && dueDate && today(now) <= dueDate ? 10 : 0,
  }
  return { ...progress, points: [...progress.points, claim] }
}

export function claimDiagnostic(progress: WorkbookProgress, studentId: string, request: QuestionRequest, now = new Date()): WorkbookProgress {
  if (hasClaim(progress.points, studentId, request)) return progress
  return {
    ...progress,
    points: [...progress.points, { studentId, request, earnedAt: now.toISOString(), source: 'check-in', completion: 0, accuracy: 0, onTime: 0 }],
  }
}

export function pointsForStudent(progress: WorkbookProgress, studentId: string, now = new Date()): { total: number; thisWeek: number } {
  const weekStart = new Date(now)
  weekStart.setHours(0, 0, 0, 0)
  weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + 6) % 7)
  return progress.points.reduce((result, claim) => {
    if (claim.studentId !== studentId) return result
    const earned = claim.completion + claim.accuracy + claim.onTime
    result.total += earned
    if (claim.earnedAt) {
      const time = new Date(claim.earnedAt).getTime()
      if (time >= weekStart.getTime() && time <= now.getTime()) result.thisWeek += earned
    }
    return result
  }, { total: 0, thisWeek: 0 })
}
