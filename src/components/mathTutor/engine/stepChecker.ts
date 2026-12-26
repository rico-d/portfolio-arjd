import { compare, divide, MathLimitExceeded, negate, subtract, ZERO } from './rational'
import type { Rational } from './rational'
import { InvalidInput, parseMath, UnsupportedMath } from './parser'
import type { ParsedMath, Polynomial, RelationOperator } from './parser'

export type StepVerdict =
  | 'final_correct'
  | 'on_path'
  | 'valid_off_path'
  | 'no_progress'
  | 'invalid_input'
  | 'incorrect'
  | 'undetermined'

export interface StepCheckInput {
  question: string
  line: string
  previousLines?: string[]
  solutionPath: string[]
  finalAnswer: string
}

type SolutionSet =
  | { kind: 'all' }
  | { kind: 'empty' }
  | { kind: 'point'; value: Rational }
  | { kind: 'interval'; value: Rational; direction: 'less' | 'greater'; inclusive: boolean }

function difference(left: Polynomial, right: Polynomial): Polynomial {
  const result = Array.from({ length: Math.max(left.length, right.length) }, (_, index) =>
    subtract(left[index] ?? ZERO, right[index] ?? ZERO),
  )
  while (result.length > 1 && result[result.length - 1].numerator === 0n) result.pop()
  return result
}

function constantComparison(value: number, operator: RelationOperator): boolean {
  switch (operator) {
    case '=': return value === 0
    case '<': return value < 0
    case '>': return value > 0
    case '<=': return value <= 0
    case '>=': return value >= 0
  }
}

function solutionSet(parsed: ParsedMath): SolutionSet {
  if (!parsed.operator || !parsed.right) throw new UnsupportedMath('Expected a relation')
  const polynomial = difference(parsed.left, parsed.right)
  if (polynomial.length > 2) throw new UnsupportedMath('Nonlinear relation')
  const constant = polynomial[0]
  const coefficient = polynomial[1] ?? ZERO
  if (coefficient.numerator === 0n) {
    return { kind: constantComparison(compare(constant, ZERO), parsed.operator) ? 'all' : 'empty' }
  }
  const value = divide(negate(constant), coefficient)
  if (parsed.operator === '=') return { kind: 'point', value }
  const less = parsed.operator === '<' || parsed.operator === '<='
  const reversed = coefficient.numerator < 0n
  return {
    kind: 'interval',
    value,
    direction: less !== reversed ? 'less' : 'greater',
    inclusive: parsed.operator === '<=' || parsed.operator === '>=',
  }
}

function sameSolutionSet(a: SolutionSet, b: SolutionSet): boolean {
  if (a.kind === 'all' || a.kind === 'empty') return a.kind === b.kind
  if (a.kind === 'point') return b.kind === 'point' && compare(a.value, b.value) === 0
  return b.kind === 'interval'
    && compare(a.value, b.value) === 0
    && a.direction === b.direction
    && a.inclusive === b.inclusive
}

function equivalent(question: ParsedMath, line: ParsedMath): boolean {
  if (question.variable && line.variable && question.variable !== line.variable) {
    throw new UnsupportedMath('Different variables')
  }
  if (!question.operator && !line.operator) {
    return difference(question.left, line.left).every((coefficient) => coefficient.numerator === 0n)
  }
  if (!question.operator || !line.operator) throw new UnsupportedMath('Cannot compare an expression with a relation')
  return sameSolutionSet(solutionSet(question), solutionSet(line))
}

export function checkStep(input: StepCheckInput): StepVerdict {
  let question: ParsedMath
  try {
    question = parseMath(input.question)
  } catch (error) {
    if (error instanceof UnsupportedMath || error instanceof MathLimitExceeded) return 'undetermined'
    if (error instanceof InvalidInput) throw new Error('Invalid question configuration', { cause: error })
    throw error
  }

  let line: ParsedMath
  try {
    line = parseMath(input.line)
  } catch (error) {
    if (error instanceof InvalidInput) return 'invalid_input'
    if (error instanceof UnsupportedMath || error instanceof MathLimitExceeded) return 'undetermined'
    throw error
  }

  const parseConfiguredStep = (value: string): ParsedMath => {
    try {
      return parseMath(value)
    } catch (error) {
      if (error instanceof InvalidInput || error instanceof UnsupportedMath || error instanceof MathLimitExceeded) {
        throw new Error('Invalid solution configuration', { cause: error })
      }
      throw error
    }
  }

  try {
    if (question.signature === line.signature || (input.previousLines ?? []).some((entry) => parseConfiguredStep(entry).signature === line.signature)) {
      return 'no_progress'
    }
    if (!equivalent(question, line)) return 'incorrect'
    if (parseConfiguredStep(input.finalAnswer).signature === line.signature) return 'final_correct'
    if (input.solutionPath.some((entry) => parseConfiguredStep(entry).signature === line.signature)) return 'on_path'
    return 'valid_off_path'
  } catch (error) {
    if (error instanceof UnsupportedMath || error instanceof MathLimitExceeded) return 'undetermined'
    throw error
  }
}
