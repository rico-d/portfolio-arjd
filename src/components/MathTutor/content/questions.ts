import type { Difficulty, Question, QuestionRequest, SolutionStep, Subtopic, SubtopicId } from '../types'

export const SUBTOPICS: readonly Subtopic[] = [
  { id: 'one-step', title: 'One-step equations' },
  { id: 'two-step', title: 'Two-step equations' },
  { id: 'brackets', title: 'Equations with brackets' },
  { id: 'both-sides', title: 'Variables on both sides' },
]

const difficultyRanges: Record<Difficulty, { minAnswer: number; maxAnswer: number; maxCoefficient: number }> = {
  easy: { minAnswer: 1, maxAnswer: 9, maxCoefficient: 4 },
  medium: { minAnswer: -9, maxAnswer: 9, maxCoefficient: 7 },
  hard: { minAnswer: -20, maxAnswer: 20, maxCoefficient: 12 },
}

function randomForSeed(seed: number, subtopicId: SubtopicId, difficulty: Difficulty) {
  let state = seed
  for (const character of `${subtopicId}:${difficulty}`) {
    state = (Math.imul(state, 31) + character.charCodeAt(0)) >>> 0
  }
  return (minimum: number, maximum: number): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return minimum + state % (maximum - minimum + 1)
  }
}

function withCoefficient(coefficient: number): string {
  return coefficient === 1 ? 'x' : `${coefficient}x`
}

function makeQuestion(request: QuestionRequest, prompt: string, steps: SolutionStep[]): Question {
  return {
    ...request,
    id: `${request.subtopicId}:${request.difficulty}:${request.seed}`,
    prompt,
    steps,
    finalAnswer: steps[steps.length - 1].line,
  }
}

export function generateQuestion(request: QuestionRequest): Question {
  const { seed, subtopicId, difficulty } = request
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('Seed must be an unsigned 32-bit integer')
  }
  if (!Object.hasOwn(difficultyRanges, difficulty)) throw new RangeError('Unknown difficulty')
  if (!SUBTOPICS.some((subtopic) => subtopic.id === subtopicId)) throw new RangeError('Unknown subtopic')

  const range = difficultyRanges[difficulty]
  const random = randomForSeed(seed, subtopicId, difficulty)
  const answer = random(range.minAnswer, range.maxAnswer)
  const constant = random(1, range.maxCoefficient)
  const coefficient = random(2, range.maxCoefficient)
  const finalStep = { line: `x=${answer}`, hint: 'Isolate x to find its value.' }

  switch (subtopicId) {
    case 'one-step':
      return makeQuestion(request, `x+${constant}=${answer + constant}`, [
        { ...finalStep, hint: `Subtract ${constant} from both sides.` },
      ])
    case 'two-step':
      return makeQuestion(request, `${coefficient}x+${constant}=${coefficient * answer + constant}`, [
        { line: `${coefficient}x=${coefficient * answer}`, hint: `Subtract ${constant} from both sides.` },
        { ...finalStep, hint: `Divide both sides by ${coefficient}.` },
      ])
    case 'brackets':
      return makeQuestion(request, `${coefficient}(x+${constant})=${coefficient * (answer + constant)}`, [
        { line: `${coefficient}x+${coefficient * constant}=${coefficient * (answer + constant)}`, hint: `Multiply both terms inside the brackets by ${coefficient}.` },
        { line: `${coefficient}x=${coefficient * answer}`, hint: `Subtract ${coefficient * constant} from both sides.` },
        { ...finalStep, hint: `Divide both sides by ${coefficient}.` },
      ])
    case 'both-sides': {
      const rightCoefficient = random(1, range.maxCoefficient - 2)
      const leftCoefficient = rightCoefficient + coefficient
      const rightConstant = coefficient * answer + constant
      const signedConstant = rightConstant < 0 ? `${rightConstant}` : `+${rightConstant}`
      return makeQuestion(request, `${leftCoefficient}x+${constant}=${withCoefficient(rightCoefficient)}${signedConstant}`, [
        { line: `${coefficient}x+${constant}=${rightConstant}`, hint: `Subtract ${withCoefficient(rightCoefficient)} from both sides.` },
        { line: `${coefficient}x=${coefficient * answer}`, hint: `Subtract ${constant} from both sides.` },
        { ...finalStep, hint: `Divide both sides by ${coefficient}.` },
      ])
    }
  }
}
