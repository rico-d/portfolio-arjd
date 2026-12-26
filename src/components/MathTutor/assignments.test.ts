import { describe, expect, it } from 'vitest'
import { adaptiveStatus, assignmentStatus, nextSeed, studentSessions } from './assignments'
import { calculateMastery } from './engine/mastery'
import type { AdaptiveAttempt, Assignment, WorkbookProgress } from './types'

function attempt(seed: number, incorrect = false): AdaptiveAttempt {
  return {
    request: { subtopicId: 'one-step', difficulty: 'easy', seed },
    hintUsed: false,
    lines: [
      ...(incorrect ? [{ value: 'x=99', verdict: 'incorrect' as const, source: 'entered' as const }] : []),
      { value: 'x=1', verdict: 'final_correct', source: 'entered' },
    ],
  }
}

describe('assignment mastery and results', () => {
  it('shares mastery and seed allocation with practice without applying later sessions to earlier assignments', () => {
    const assignment: Assignment = {
      id: 'a', title: 'Assignment', mode: 'adaptive', studentIds: ['demo-student-1'],
      startDate: '2020-01-01', dueDate: '2020-01-02', helpEnabled: true, target: 'developing',
      subtopicIds: ['one-step'], questions: [],
      work: [{ studentId: 'demo-student-1', questions: {}, sessions: {
        'one-step': { target: 'developing', startedAt: '2020-01-02T00:00:00.000Z', attempts: [attempt(1)] },
      } }],
    }
    const progress: WorkbookProgress = {
      version: 5, questions: {}, assignments: [assignment], checkIns: [], points: [],
      adaptive: [{ studentId: 'demo-student-1', subtopicId: 'one-step', sessions: [
        { target: 'proficient', startedAt: '2020-01-01T00:00:00.000Z', attempts: [attempt(0)] },
        { target: 'proficient', startedAt: '2020-01-03T00:00:00.000Z', attempts: [attempt(2)] },
      ] }],
    }
    const session = assignment.work[0].sessions['one-step']
    if (!session) throw new Error('Missing session')
    expect(calculateMastery(studentSessions(progress, 'demo-student-1', 'one-step')).questions).toBe(3)
    expect(adaptiveStatus(progress, 'demo-student-1', 'one-step', session)).toBe('target_met')
    expect(assignmentStatus(progress, assignment, 'demo-student-1')).toBe('complete')
    expect(nextSeed(progress, 'demo-student-1', 'one-step')).toBe(3)
    expect(nextSeed(progress, 'demo-student-2', 'one-step')).toBe(0)
    session.attempts = [attempt(1, true)]
    expect(adaptiveStatus(progress, 'demo-student-1', 'one-step', session)).toBe('in_progress')
  })

  it('flags an assigned adaptive session that reaches the 15-question cap', () => {
    const assignment: Assignment = {
      id: 'cap', title: 'Cap', mode: 'adaptive', studentIds: ['demo-student-1'],
      startDate: '2020-01-01', dueDate: '2020-01-02', helpEnabled: true, target: 'mastered',
      subtopicIds: ['one-step'], questions: [],
      work: [{ studentId: 'demo-student-1', questions: {}, sessions: {
        'one-step': { target: 'mastered', attempts: Array.from({ length: 15 }, (_, index) => attempt(index, true)) },
      } }],
    }
    const progress: WorkbookProgress = { version: 5, questions: {}, adaptive: [], assignments: [assignment], checkIns: [], points: [] }
    expect(assignmentStatus(progress, assignment, 'demo-student-1')).toBe('needs help')
  })
})
