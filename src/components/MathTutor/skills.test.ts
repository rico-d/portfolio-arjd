import { describe, expect, it } from 'vitest'
import { studentSessions, nextSeed } from './assignments'
import { calculateMastery } from './engine/mastery'
import { recommendSubtopic, skillMap } from './skills'
import type { AdaptiveTrack, CheckInAnswer, SubtopicId, WorkbookProgress } from './types'

function track(subtopicId: SubtopicId, count: number): AdaptiveTrack {
  return {
    studentId: 'demo-student-1', subtopicId,
    sessions: [{
      target: 'proficient',
      attempts: Array.from({ length: count }, (_, seed) => ({
        request: { subtopicId, difficulty: 'easy', seed },
        hintUsed: false,
        lines: [{ value: 'x=1', verdict: 'final_correct', source: 'entered' }],
      })),
    }],
  }
}

function progress(adaptive: AdaptiveTrack[] = []): WorkbookProgress {
  return { version: 5, questions: {}, adaptive, assignments: [], checkIns: [], points: [] }
}

describe('skill prerequisites and check-ins', () => {
  it('requires proficient one-step and two-step mastery for the branched prerequisites', () => {
    expect(skillMap(progress(), 'demo-student-1').map((skill) => skill.eligible)).toEqual([true, false, false, false])
    expect(skillMap(progress([track('one-step', 3)]), 'demo-student-1').map((skill) => skill.eligible)).toEqual([true, false, false, false])
    expect(skillMap(progress([track('one-step', 4)]), 'demo-student-1').map((skill) => skill.eligible)).toEqual([true, true, false, false])
    expect(skillMap(progress([track('one-step', 4), track('two-step', 4)]), 'demo-student-1').map((skill) => skill.eligible)).toEqual([true, true, true, true])
  })

  it('recommends an incorrect eligible subtopic, never one with unmet prerequisites', () => {
    const answers: CheckInAnswer[] = [{
      request: { subtopicId: 'brackets', difficulty: 'easy', seed: 0 },
      line: { value: 'x=1000', verdict: 'incorrect', source: 'entered' },
      answeredAt: '2024-01-02T00:00:00.000Z',
    }]
    expect(recommendSubtopic(progress(), 'demo-student-1', answers)).toBe('one-step')
    expect(recommendSubtopic(progress([track('one-step', 4)]), 'demo-student-1', answers)).toBe('two-step')
    expect(recommendSubtopic(progress([track('one-step', 4), track('two-step', 4)]), 'demo-student-1', answers)).toBe('brackets')
  })

  it('counts completed incorrect diagnostic answers once and reserves their question seeds', () => {
    const saved = progress()
    saved.checkIns.push({
      id: 'check-1', studentId: 'demo-student-1', startedAt: '2024-01-01T00:00:00.000Z',
      answers: [{
        request: { subtopicId: 'one-step', difficulty: 'easy', seed: 0 },
        line: { value: 'x=1000', verdict: 'incorrect', source: 'entered' },
        answeredAt: '2024-01-01T00:00:01.000Z',
      }],
    })
    const mastery = calculateMastery(studentSessions(saved, 'demo-student-1', 'one-step'))
    expect(mastery.questions).toBe(1)
    expect(mastery.probability).toBeCloseTo(0.1272727273)
    expect(nextSeed(saved, 'demo-student-1', 'one-step')).toBe(1)
    expect(calculateMastery(studentSessions(saved, 'demo-student-2', 'one-step')).questions).toBe(0)
    expect(calculateMastery(studentSessions(saved, 'demo-student-1', 'one-step')).questions).toBe(1)
  })
})
