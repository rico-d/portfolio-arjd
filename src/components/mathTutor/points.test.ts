import { describe, expect, it } from 'vitest'
import { claimCompletion, claimDiagnostic, legacyClaims, pointsForStudent } from './points'
import type { QuestionRequest, WorkbookLine, WorkbookProgress } from './types'

const request: QuestionRequest = { subtopicId: 'one-step', difficulty: 'easy', seed: 0 }
const final: WorkbookLine = { value: 'x=1', verdict: 'final_correct', source: 'entered' }
const wrong: WorkbookLine = { value: 'x=1000', verdict: 'incorrect', source: 'entered' }
const skipped: WorkbookLine = { value: 'x=1', verdict: 'final_correct', source: 'skipped' }
const empty = (): WorkbookProgress => ({ version: 5, questions: {}, adaptive: [], assignments: [], checkIns: [], points: [] })

describe('student points', () => {
  it('awards completion, full marks and on-time bonuses with the specified penalties', () => {
    const now = new Date(2026, 11, 26, 12)
    const perfect = claimCompletion(empty(), 'demo-student-1', request, [final], 'assignment', '2026-12-26', now)
    expect(pointsForStudent(perfect, 'demo-student-1', now)).toEqual({ total: 20, thisWeek: 20 })
    const incorrect = claimCompletion(empty(), 'demo-student-1', request, [wrong, final], 'assignment', '2026-12-26', now)
    expect(pointsForStudent(incorrect, 'demo-student-1', now).total).toBe(16)
    const skippedOnTime = claimCompletion(empty(), 'demo-student-1', request, [skipped], 'assignment', '2026-12-26', now)
    expect(pointsForStudent(skippedOnTime, 'demo-student-1', now).total).toBe(10)
    const late = claimCompletion(empty(), 'demo-student-1', request, [final], 'assignment', '2026-12-25', now)
    expect(pointsForStudent(late, 'demo-student-1', now).total).toBe(10)
    const practice = claimCompletion(empty(), 'demo-student-1', request, [final], 'practice', undefined, now)
    expect(pointsForStudent(practice, 'demo-student-1', now).total).toBe(10)
    const unreadable: WorkbookLine = { value: 'x=', verdict: 'invalid_input', source: 'entered' }
    expect(pointsForStudent(claimCompletion(empty(), 'demo-student-1', request, [unreadable, final], 'practice', undefined, now), 'demo-student-1', now).total).toBe(10)
    expect(() => claimCompletion(empty(), 'demo-student-1', request, [wrong], 'practice', undefined, now)).toThrow('incomplete')
  })

  it('prevents repeats across modes and diagnostics while keeping students separate', () => {
    const now = new Date(2026, 11, 26, 12)
    let progress = claimCompletion(empty(), 'demo-student-1', request, [skipped], 'practice', undefined, now)
    progress = claimCompletion(progress, 'demo-student-1', request, [final], 'assignment', '2026-12-26', now)
    expect(progress.points).toHaveLength(1)
    expect(pointsForStudent(progress, 'demo-student-1', now).total).toBe(0)
    progress = claimDiagnostic(progress, 'demo-student-2', request, now)
    progress = claimCompletion(progress, 'demo-student-2', request, [final], 'practice', undefined, now)
    expect(pointsForStudent(progress, 'demo-student-2', now).total).toBe(0)
    progress = claimCompletion(progress, 'demo-student-3', request, [final], 'practice', undefined, now)
    expect(pointsForStudent(progress, 'demo-student-3', now).total).toBe(10)
  })

  it('limits weekly totals to the current local Monday-to-Sunday week', () => {
    let progress = claimCompletion(empty(), 'demo-student-1', request, [final], 'practice', undefined, new Date(2026, 11, 20, 12))
    progress = claimCompletion(progress, 'demo-student-1', { ...request, seed: 1 }, [final], 'practice', undefined, new Date(2026, 11, 21, 0, 0))
    progress = claimCompletion(progress, 'demo-student-1', { ...request, seed: 2 }, [final], 'practice', undefined, new Date(2026, 11, 28, 0, 0))
    expect(pointsForStudent(progress, 'demo-student-1', new Date(2026, 11, 27, 12))).toEqual({ total: 30, thisWeek: 10 })
  })

  it('reserves older completed questions without inventing timestamps or retroactive points', () => {
    const old = empty()
    old.adaptive.push({ studentId: 'demo-student-1', subtopicId: 'one-step', sessions: [{ target: 'proficient', attempts: [{ request, hintUsed: false, lines: [final] }] }] })
    old.checkIns.push({ id: 'check', studentId: 'demo-student-2', startedAt: '2024-01-01T00:00:00.000Z', answers: [{
      request, line: wrong, answeredAt: '2024-01-01T00:00:01.000Z',
    }] })
    old.points = legacyClaims(old)
    expect(old.points).toHaveLength(2)
    expect(old.points.every((claim) => claim.source === 'legacy' && claim.earnedAt === null)).toBe(true)
    expect(pointsForStudent(claimCompletion(old, 'demo-student-1', request, [final], 'practice'), 'demo-student-1').total).toBe(0)
  })
})
