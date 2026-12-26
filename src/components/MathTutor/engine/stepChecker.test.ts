/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { checkStep as browserCheckStep } from './stepChecker'
import type { StepCheckInput, StepVerdict } from './stepChecker'

const { checkStep: serverCheckStep } = createRequire(import.meta.url)('../../../../server/domain/mathTutor/engine/stepChecker.js') as typeof import('./stepChecker')

const equation: StepCheckInput = {
  question: '2x+3=11',
  line: '',
  solutionPath: ['2x=8'],
  finalAnswer: 'x=4',
}

for (const [implementation, checkStep] of [['browser', browserCheckStep], ['server', serverCheckStep]] as const) {
describe(`${implementation} checker`, () => {
describe('step checker specification', () => {
  const examples: Array<[string, StepCheckInput, StepVerdict]> = [
    ['known step', { ...equation, line: '2x=8' }, 'on_path'],
    ['equivalent off-path equation', { ...equation, line: '4x=16' }, 'valid_off_path'],
    ['repeated question', { ...equation, line: '2x+3=11' }, 'no_progress'],
    ['final answer', { ...equation, line: 'x=4' }, 'final_correct'],
    ['equivalent but not final form', { ...equation, line: 'x=8/2' }, 'valid_off_path'],
    ['wrong answer', { ...equation, line: 'x=7' }, 'incorrect'],
    ['incorrect distribution', { question: '3(x-2)=12', line: '3x-2=12', solutionPath: [], finalAnswer: 'x=6' }, 'incorrect'],
    ['inequality not reversed', { question: '-2x<6', line: 'x<-3', solutionPath: [], finalAnswer: 'x>-3' }, 'incorrect'],
    ['inequality reversed', { question: '-2x<6', line: 'x>-3', solutionPath: [], finalAnswer: 'x>-3' }, 'final_correct'],
    ['malformed input', { ...equation, line: '2x+=' }, 'invalid_input'],
    ['nonlinear equation', { question: 'x^2=9', line: 'x=3', solutionPath: [], finalAnswer: 'x=3' }, 'undetermined'],
    ['oversized exponent', { ...equation, line: '9^9^9^9' }, 'invalid_input'],
    ['function call', { ...equation, line: 'alert(1)' }, 'invalid_input'],
  ]

  it.each(examples)('%s', (_name, input, expected) => {
    expect(checkStep(input)).toBe(expected)
  })
})

describe('step checker edge cases', () => {
  const cases: Array<[string, StepCheckInput, StepVerdict]> = [
    ['previous line with whitespace', { ...equation, line: '2x = 8', previousLines: ['2x=8'] }, 'no_progress'],
    ['final answer before path', { ...equation, line: 'x=4', solutionPath: ['x=4'] }, 'final_correct'],
    ['fractional coefficient', { question: 'x/2=3', line: 'x=6', solutionPath: [], finalAnswer: 'x=6' }, 'final_correct'],
    ['decimal coefficient', { question: '0.5x=1.5', line: 'x=3', solutionPath: [], finalAnswer: 'x=3' }, 'final_correct'],
    ['fraction and decimal equivalent', { question: 'x/2=1.5', line: 'x=3', solutionPath: [], finalAnswer: 'x=3' }, 'final_correct'],
    ['fraction not equal', { question: 'x/3=1', line: 'x=2', solutionPath: [], finalAnswer: 'x=3' }, 'incorrect'],
    ['less than inclusive', { question: '2x<=6', line: 'x<=3', solutionPath: [], finalAnswer: 'x<=3' }, 'final_correct'],
    ['strictness matters', { question: '2x<=6', line: 'x<3', solutionPath: [], finalAnswer: 'x<=3' }, 'incorrect'],
    ['reverse greater or equal', { question: '-2x>=6', line: 'x<=-3', solutionPath: [], finalAnswer: 'x<=-3' }, 'final_correct'],
    ['equivalent sides swapped', { question: 'x<3', line: '3>x', solutionPath: [], finalAnswer: 'x<3' }, 'valid_off_path'],
    ['all values', { question: '2x=2x', line: '3=3', solutionPath: [], finalAnswer: '0=0' }, 'valid_off_path'],
    ['no values', { question: '2x=2x+1', line: '3=4', solutionPath: [], finalAnswer: '0=1' }, 'valid_off_path'],
    ['all differs from none', { question: '2x=2x', line: '3=4', solutionPath: [], finalAnswer: '0=0' }, 'incorrect'],
    ['expression expansion', { question: '3(x-2)', line: '3x-6', solutionPath: [], finalAnswer: '3x-6' }, 'final_correct'],
    ['polynomial expansion', { question: '(x+1)^2', line: 'x^2+2x+1', solutionPath: [], finalAnswer: 'x^2+2x+1' }, 'final_correct'],
    ['expression does not match', { question: '(x+1)^2', line: 'x^2+1', solutionPath: [], finalAnswer: 'x^2+2x+1' }, 'incorrect'],
    ['multiplication precedence', { question: '-x^2', line: '(-x)^2', solutionPath: [], finalAnswer: '-x^2' }, 'incorrect'],
    ['variable denominator', { ...equation, line: '1/x=1/4' }, 'undetermined'],
    ['different variable', { ...equation, line: 'y=4' }, 'undetermined'],
    ['multiple variables', { ...equation, line: 'x+y=4' }, 'undetermined'],
    ['expression versus equation', { ...equation, line: '4' }, 'undetermined'],
    ['division by zero', { ...equation, line: 'x=4/0' }, 'invalid_input'],
    ['zero to zeroth power', { ...equation, line: 'x=0^0' }, 'undetermined'],
    ['variable to zeroth power', { question: 'x^0=1', line: 'x=x', solutionPath: [], finalAnswer: 'x=x' }, 'undetermined'],
    ['too many digits', { ...equation, line: 'x=1234567890' }, 'invalid_input'],
    ['too many characters', { ...equation, line: ' '.repeat(201) }, 'invalid_input'],
    ['too much nesting', { ...equation, line: `${'('.repeat(11)}x${')'.repeat(11)}=4` }, 'invalid_input'],
    ['missing parenthesis', { ...equation, line: '(x=4' }, 'invalid_input'],
    ['chained relation', { ...equation, line: 'x=4=4' }, 'invalid_input'],
    ['chained exponent', { ...equation, line: 'x=2^2^1' }, 'invalid_input'],
    ['missing exponent', { ...equation, line: 'x=2^' }, 'invalid_input'],
    ['empty input', { ...equation, line: '' }, 'invalid_input'],
    ['unsupported polynomial degree', { question: 'x^4*x', line: 'x^5', solutionPath: [], finalAnswer: 'x^5' }, 'undetermined'],
    ['bounded huge constants', { ...equation, line: 'x=((((((999999999^4)^4)^4)^4)^4)^4)' }, 'undetermined'],
  ]

  it.each(cases)('%s', (_name, input, expected) => {
    expect(checkStep(input)).toBe(expected)
  })

  it('surfaces malformed solution configuration rather than blaming the student', () => {
    expect(() => checkStep({ ...equation, line: 'x=4', finalAnswer: 'x=' }))
      .toThrow('Invalid solution configuration')
  })

  it('surfaces a malformed question rather than blaming the student', () => {
    expect(() => checkStep({ ...equation, question: 'x=', line: 'x=4' }))
      .toThrow('Invalid question configuration')
  })
})

describe('generated linear examples', () => {
  const cases: Array<[string, StepCheckInput, StepVerdict]> = []
  for (let value = -15; value <= 15; value++) {
    cases.push(
      [`equation path for ${value}`, {
        question: `2x+3=${2 * value + 3}`,
        line: `2x=${2 * value}`,
        solutionPath: [`2x=${2 * value}`],
        finalAnswer: `x=${value}`,
      }, 'on_path'],
      [`equation wrong answer for ${value}`, {
        question: `2x+3=${2 * value + 3}`,
        line: `x=${value + 1}`,
        solutionPath: [],
        finalAnswer: `x=${value}`,
      }, 'incorrect'],
      [`negative inequality for ${value}`, {
        question: `-2x<${-2 * value}`,
        line: `x>${value}`,
        solutionPath: [],
        finalAnswer: `x>${value}`,
      }, 'final_correct'],
      [`expression expansion for ${value}`, {
        question: `3(x+${value})`,
        line: `3x+${3 * value}`,
        solutionPath: [],
        finalAnswer: `3x+${3 * value}`,
      }, 'final_correct'],
    )
  }

  it.each(cases)('%s', (_name, input, expected) => {
    expect(checkStep(input)).toBe(expected)
  })
})
})
}
