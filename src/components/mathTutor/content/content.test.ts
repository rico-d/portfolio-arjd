import { describe, expect, it } from 'vitest'
import { checkStep } from '../engine/stepChecker'
import type { Difficulty, SolutionStep } from '../types'
import { LESSONS } from './lessons'
import { generateQuestion, SUBTOPICS } from './questions'
import { SEED_CLASS } from './seedClass'

function expectSolvable(prompt: string, steps: SolutionStep[], context: string) {
  expect(steps.length, context).toBeGreaterThan(0)
  const solutionPath = steps.map((step) => step.line)
  const finalAnswer = solutionPath[solutionPath.length - 1]
  const previousLines: string[] = []
  for (const [index, step] of steps.entries()) {
    expect(step.hint.trim(), context).not.toBe('')
    const verdict = checkStep({ question: prompt, line: step.line, previousLines, solutionPath, finalAnswer })
    expect(verdict, `${context}, step ${index + 1}`).toBe(index === steps.length - 1 ? 'final_correct' : 'on_path')
    previousLines.push(step.line)
  }
}

describe('seeded question templates', () => {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard']

  for (const { id } of SUBTOPICS) {
    for (const difficulty of difficulties) {
      it(`${id}: generates solvable ${difficulty} questions across 500 seeds`, () => {
        for (let seed = 0; seed < 500; seed++) {
          const question = generateQuestion({ subtopicId: id, difficulty, seed })
          const context = `${id}, ${difficulty}, seed ${seed}`
          expect(question.finalAnswer, context).toBe(question.steps[question.steps.length - 1].line)
          expect(question.prompt, context).not.toContain('+-')
          expectSolvable(question.prompt, question.steps, context)
        }
      })
    }
  }

  it('is deterministic for the same request and varies across seeds', () => {
    const request = { subtopicId: 'two-step', difficulty: 'medium', seed: 42 } as const
    expect(generateQuestion(request)).toEqual(generateQuestion(request))
    const prompts = new Set(Array.from({ length: 20 }, (_, seed) =>
      generateQuestion({ ...request, seed }).prompt,
    ))
    expect(prompts.size).toBeGreaterThan(1)
  })

  it.each([-1, 0x100000000, 1.5, Number.NaN])('rejects invalid seed %s', (seed) => {
    expect(() => generateQuestion({ subtopicId: 'one-step', difficulty: 'easy', seed })).toThrow(RangeError)
  })

  it('accepts the unsigned 32-bit seed boundaries', () => {
    for (const seed of [0, 0xffffffff]) {
      const question = generateQuestion({ subtopicId: 'brackets', difficulty: 'hard', seed })
      expectSolvable(question.prompt, question.steps, `seed ${seed}`)
    }
  })

  it('rejects unknown subtopics and difficulties', () => {
    expect(() => generateQuestion({ subtopicId: 'other' as never, difficulty: 'easy', seed: 0 })).toThrow('Unknown subtopic')
    expect(() => generateQuestion({ subtopicId: 'one-step', difficulty: 'other' as never, seed: 0 })).toThrow('Unknown difficulty')
  })
})

describe('lesson and class content', () => {
  it('provides a solvable worked example for every subtopic', () => {
    expect(Object.keys(LESSONS).sort()).toEqual(SUBTOPICS.map((subtopic) => subtopic.id).sort())
    for (const subtopic of SUBTOPICS) {
      const lesson = LESSONS[subtopic.id]
      expect(lesson.subtopicId).toBe(subtopic.id)
      expect(lesson.title).toBe(subtopic.title)
      expect(lesson.explanation.trim()).not.toBe('')
      expectSolvable(lesson.example.question, lesson.example.steps, subtopic.id)
    }
  })

  it('uses unique fictional sample student identifiers', () => {
    expect(SEED_CLASS.students.length).toBeGreaterThan(0)
    expect(new Set(SEED_CLASS.students.map((student) => student.id)).size).toBe(SEED_CLASS.students.length)
    for (const student of SEED_CLASS.students) {
      expect(student.name).toMatch(/^Student [A-Z]$/)
    }
  })
})
