import { describe, expect, it } from 'vitest'
import type { AdaptiveAttempt, AdaptiveSession, Difficulty, MasteryTarget } from '../types'
import { calculateMastery, masteryLevel, nextDifficulty, sessionStatus } from './mastery'

function attempt(seed: number, difficulty: Difficulty, outcome: 'correct' | 'incorrect' | 'skipped' | 'incomplete', hintUsed = false): AdaptiveAttempt {
  return {
    request: { subtopicId: 'two-step', difficulty, seed },
    hintUsed,
    lines: outcome === 'incomplete' ? [] : [
      ...(outcome === 'incorrect' ? [{ value: 'x=0', verdict: 'incorrect' as const, source: 'entered' as const }] : []),
      { value: 'x=1', verdict: 'final_correct', source: outcome === 'skipped' ? 'skipped' : 'entered' },
    ],
  }
}

function session(attempts: AdaptiveAttempt[], target: MasteryTarget = 'proficient'): AdaptiveSession {
  return { target, attempts }
}

describe('Bayesian mastery', () => {
  it('uses the specified initial probability, slip, guess and learning rates', () => {
    expect(calculateMastery([]).probability).toBe(0.2)
    expect(calculateMastery([session([attempt(0, 'easy', 'correct')])]).probability).toBeCloseTo(0.5764705882)
    expect(calculateMastery([session([attempt(0, 'easy', 'incorrect')])]).probability).toBeCloseTo(0.1272727273)
    expect(calculateMastery([session([attempt(0, 'easy', 'correct', true)])]).probability).toBeCloseTo(0.4857142857)
  })

  it('treats a skip as incorrect and ignores incomplete and duplicate questions', () => {
    const skipped = attempt(0, 'easy', 'skipped')
    const result = calculateMastery([session([skipped, skipped, attempt(1, 'hard', 'incomplete')])])
    expect(result.questions).toBe(1)
    expect(result.hardQuestions).toBe(0)
    expect(result.probability).toBeCloseTo(0.1272727273)
  })

  it('requires both the probability and question minimums for each level', () => {
    expect(masteryLevel(0.4, 1, 0)).toBe('starting')
    expect(masteryLevel(0.4, 2, 0)).toBe('developing')
    expect(masteryLevel(0.7, 3, 0)).toBe('developing')
    expect(masteryLevel(0.7, 4, 0)).toBe('proficient')
    expect(masteryLevel(0.9, 6, 1)).toBe('proficient')
    expect(masteryLevel(0.9, 6, 2)).toBe('mastered')
  })

  it('uses the exact difficulty boundaries', () => {
    expect(nextDifficulty(0.399999)).toBe('easy')
    expect(nextDifficulty(0.4)).toBe('medium')
    expect(nextDifficulty(0.699999)).toBe('medium')
    expect(nextDifficulty(0.7)).toBe('hard')
  })

  it('gives a strong student harder questions and a weak student easier questions', () => {
    const strong = session([], 'mastered')
    const weak = session([], 'mastered')
    const strongDifficulties: Difficulty[] = []
    const weakDifficulties: Difficulty[] = []
    for (let seed = 0; seed < 6; seed++) {
      const strongDifficulty = nextDifficulty(calculateMastery([strong]).probability)
      const weakDifficulty = nextDifficulty(calculateMastery([weak]).probability)
      strongDifficulties.push(strongDifficulty)
      weakDifficulties.push(weakDifficulty)
      strong.attempts.push(attempt(seed, strongDifficulty, 'correct'))
      weak.attempts.push(attempt(seed, weakDifficulty, seed < 2 ? 'correct' : 'incorrect'))
    }
    expect(strongDifficulties).toContain('hard')
    expect(weakDifficulties).toContain('hard')
    expect(weakDifficulties[weakDifficulties.length - 1]).toBe('easy')
    expect(calculateMastery([strong]).level).toBe('mastered')
  })

  it('flags needs help only after 15 completed questions without reaching the target', () => {
    const attempts = Array.from({ length: 15 }, (_, seed) => attempt(seed, 'easy', 'incorrect'))
    const capped = session(attempts, 'proficient')
    expect(sessionStatus(capped, calculateMastery([capped]))).toBe('needs_help')
    const incomplete = session([...attempts.slice(0, 14), attempt(14, 'easy', 'incomplete')])
    expect(sessionStatus(incomplete, calculateMastery([incomplete]))).toBe('in_progress')
  })

  it('lets a learner with an achieved target begin a new session', () => {
    const strong = session(Array.from({ length: 6 }, (_, seed) => attempt(seed, 'hard', 'correct')), 'mastered')
    const fresh = session([attempt(6, 'hard', 'incomplete')], 'mastered')
    const mastery = calculateMastery([strong, fresh])
    expect(mastery.level).toBe('mastered')
    expect(sessionStatus(fresh, mastery)).toBe('in_progress')
  })
})
