import type { AdaptiveAttempt, AdaptiveSession, Difficulty, MasteryLevel, MasteryTarget } from '../types'

export interface Mastery {
  probability: number
  questions: number
  hardQuestions: number
  level: MasteryLevel
}

export interface MasterySession extends AdaptiveSession {
  diagnostic?: boolean
}

export function masteryLevel(probability: number, questions: number, hardQuestions: number): MasteryLevel {
  if (probability >= 0.9 && questions >= 6 && hardQuestions >= 2) return 'mastered'
  if (probability >= 0.7 && questions >= 4) return 'proficient'
  if (probability >= 0.4 && questions >= 2) return 'developing'
  return 'starting'
}

export function nextDifficulty(probability: number): Difficulty {
  if (probability < 0.4) return 'easy'
  if (probability < 0.7) return 'medium'
  return 'hard'
}

export function targetMet(level: MasteryLevel, target: MasteryTarget): boolean {
  const ranks: Record<MasteryLevel, number> = { starting: 0, developing: 1, proficient: 2, mastered: 3 }
  return ranks[level] >= ranks[target]
}

export function isComplete(attempt: AdaptiveAttempt): boolean {
  return attempt.lines.some((line) => line.verdict === 'final_correct')
}

export function calculateMastery(sessions: readonly MasterySession[]): Mastery {
  let probability = 0.2
  let questions = 0
  let hardQuestions = 0
  const seen = new Set<string>()
  for (const session of sessions) {
    for (const attempt of session.attempts) {
      if (!isComplete(attempt) && !(session.diagnostic && attempt.lines.some((line) => line.verdict === 'incorrect'))) continue
      const { subtopicId, difficulty, seed } = attempt.request
      const id = `${subtopicId}:${difficulty}:${seed}`
      if (seen.has(id)) continue
      seen.add(id)
      const correct = !attempt.lines.some((line) => line.source === 'skipped' || line.verdict === 'incorrect')
      const guess = attempt.hintUsed ? 0.3 : 0.2
      const knownLikelihood = correct ? 0.9 : 0.1
      const unknownLikelihood = correct ? guess : 1 - guess
      const posterior = probability * knownLikelihood
        / (probability * knownLikelihood + (1 - probability) * unknownLikelihood)
      probability = posterior + (1 - posterior) * 0.1
      questions++
      if (difficulty === 'hard') hardQuestions++
    }
  }
  return { probability, questions, hardQuestions, level: masteryLevel(probability, questions, hardQuestions) }
}

export function sessionStatus(session: AdaptiveSession, mastery: Mastery): 'in_progress' | 'target_met' | 'needs_help' {
  if (session.attempts.some(isComplete) && targetMet(mastery.level, session.target)) return 'target_met'
  if (session.attempts.length >= 15 && session.attempts.every(isComplete)) return 'needs_help'
  return 'in_progress'
}
