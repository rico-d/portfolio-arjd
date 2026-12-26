import { studentSessions } from './assignments'
import { calculateMastery, targetMet } from './engine/mastery'
import type { CheckInAnswer, SubtopicId, WorkbookProgress } from './types'

export const SKILL_ORDER: readonly SubtopicId[] = ['one-step', 'two-step', 'brackets', 'both-sides']
export const PREREQUISITES: Readonly<Record<SubtopicId, readonly SubtopicId[]>> = {
  'one-step': [],
  'two-step': ['one-step'],
  brackets: ['two-step'],
  'both-sides': ['two-step'],
}

export function skillMap(progress: WorkbookProgress, studentId: string) {
  const mastery = new Map(SKILL_ORDER.map((id) =>
    [id, calculateMastery(studentSessions(progress, studentId, id))] as const,
  ))
  return SKILL_ORDER.map((id) => {
    const skillMastery = mastery.get(id)
    if (!skillMastery) throw new Error('Unknown skill')
    return {
      id,
      mastery: skillMastery,
      prerequisites: PREREQUISITES[id],
      eligible: PREREQUISITES[id].every((required) => {
        const requiredMastery = mastery.get(required)
        if (!requiredMastery) throw new Error('Unknown prerequisite')
        return targetMet(requiredMastery.level, 'proficient')
      }),
    }
  })
}

export function recommendSubtopic(progress: WorkbookProgress, studentId: string, answers: readonly CheckInAnswer[]): SubtopicId {
  const eligible = skillMap(progress, studentId).filter((skill) => skill.eligible)
  const incorrect = eligible.find((skill) => answers.some((answer) => answer.request.subtopicId === skill.id && answer.line.verdict === 'incorrect'))
  const notProficient = eligible.find((skill) => !targetMet(skill.mastery.level, 'proficient'))
  const fallback = eligible.reduce((lowest, skill) => skill.mastery.probability < lowest.mastery.probability ? skill : lowest)
  return (incorrect ?? notProficient ?? fallback).id
}
