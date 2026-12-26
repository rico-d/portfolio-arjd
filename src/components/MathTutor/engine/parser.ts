import { add, divide, multiply, negate, ONE, rational, ZERO } from './rational'
import type { Rational } from './rational'

export class InvalidInput extends Error {}
export class UnsupportedMath extends Error {}

export type Polynomial = Rational[]
export type RelationOperator = '=' | '<' | '>' | '<=' | '>='

export interface ParsedMath {
  left: Polynomial
  operator: RelationOperator | null
  right: Polynomial | null
  variable: string | null
  signature: string
}

interface Token {
  kind: 'number' | 'variable' | 'operator' | 'end'
  text: string
}

function tokenize(input: string): Token[] {
  if (input.length > 200) throw new InvalidInput('Input exceeds 200 characters')
  const tokens: Token[] = []
  let index = 0
  while (index < input.length) {
    const remaining = input.slice(index)
    const whitespace = /^\s+/.exec(remaining)
    if (whitespace) {
      index += whitespace[0].length
      continue
    }
    const number = /^(?:\d+(?:\.\d+)?|\.\d+)/.exec(remaining)
    if (number) {
      if (number[0].replace('.', '').length > 9) throw new InvalidInput('Number exceeds 9 digits')
      tokens.push({ kind: 'number', text: number[0] })
      index += number[0].length
      continue
    }
    const identifier = /^[a-zA-Z]+/.exec(remaining)
    if (identifier) {
      if (identifier[0].length !== 1) throw new InvalidInput('Only single-letter variables are supported')
      tokens.push({ kind: 'variable', text: identifier[0] })
      index += 1
      continue
    }
    const operator = /^(?:<=|>=|[+\-*/^()=<>])/.exec(remaining)
    if (!operator) throw new InvalidInput('Unrecognized character')
    tokens.push({ kind: 'operator', text: operator[0] })
    index += operator[0].length
  }
  tokens.push({ kind: 'end', text: '' })
  return tokens
}

function trim(polynomial: Polynomial): Polynomial {
  while (polynomial.length > 1 && polynomial[polynomial.length - 1].numerator === 0n) polynomial.pop()
  return polynomial
}

function sum(a: Polynomial, b: Polynomial): Polynomial {
  return trim(Array.from({ length: Math.max(a.length, b.length) }, (_, index) => add(a[index] ?? ZERO, b[index] ?? ZERO)))
}

function product(a: Polynomial, b: Polynomial): Polynomial {
  const result = Array.from({ length: a.length + b.length - 1 }, () => ZERO)
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      result[i + j] = add(result[i + j], multiply(a[i], b[j]))
    }
  }
  const reduced = trim(result)
  if (reduced.length > 5) throw new UnsupportedMath('Polynomial degree exceeds 4')
  return reduced
}

class Parser {
  private index = 0
  private depth = 0
  private variable: string | null = null
  private readonly tokens: Token[]

  constructor(tokens: Token[]) {
    this.tokens = tokens
  }

  private current(): Token {
    return this.tokens[this.index]
  }

  private take(text: string): boolean {
    if (this.current().text !== text) return false
    this.index++
    return true
  }

  parse(): ParsedMath {
    const left = this.expression()
    const operators: RelationOperator[] = ['=', '<', '>', '<=', '>=']
    const relation = operators.find((operator) => this.current().text === operator) ?? null
    let right: Polynomial | null = null
    if (relation) {
      this.index++
      right = this.expression()
    }
    if (this.current().kind !== 'end') throw new InvalidInput('Unexpected token')
    return {
      left,
      operator: relation,
      right,
      variable: this.variable,
      signature: this.tokens.map((token) => token.text).join(''),
    }
  }

  private expression(): Polynomial {
    let result = this.term()
    while (this.current().text === '+' || this.current().text === '-') {
      const minus = this.take('-')
      if (!minus) this.take('+')
      const next = this.term()
      result = sum(result, minus ? next.map(negate) : next)
    }
    return result
  }

  private term(): Polynomial {
    let result = this.unary()
    while (true) {
      if (this.take('*')) {
        result = product(result, this.unary())
      } else if (this.take('/')) {
        const divisor = this.unary()
        if (divisor.length > 1) throw new UnsupportedMath('Variable denominator')
        if (divisor[0].numerator === 0n) throw new InvalidInput('Division by zero')
        result = result.map((coefficient) => divide(coefficient, divisor[0]))
      } else if (this.current().kind === 'variable' || this.current().text === '(') {
        result = product(result, this.unary())
      } else {
        return result
      }
    }
  }

  private unary(): Polynomial {
    if (this.take('+')) return this.unary()
    if (this.take('-')) return this.unary().map(negate)
    return this.power()
  }

  private power(): Polynomial {
    const base = this.primary()
    if (!this.take('^')) return base
    const exponent = this.current()
    if (exponent.kind !== 'number' || !/^\d+$/.test(exponent.text)) {
      if (exponent.kind === 'end' || exponent.text === ')' || exponent.text === '=') {
        throw new InvalidInput('Missing exponent')
      }
      throw new UnsupportedMath('Exponent must be a nonnegative integer')
    }
    this.index++
    const value = Number(exponent.text)
    if (value > 4) throw new InvalidInput('Exponent exceeds 4')
    if (value === 0 && (base.length > 1 || base[0].numerator === 0n)) {
      throw new UnsupportedMath('Zeroth power may be undefined')
    }
    let result: Polynomial = [ONE]
    for (let i = 0; i < value; i++) result = product(result, base)
    return result
  }

  private primary(): Polynomial {
    const token = this.current()
    if (token.kind === 'number') {
      this.index++
      const [whole, fraction = ''] = token.text.split('.')
      return [rational(BigInt((whole || '0') + fraction), 10n ** BigInt(fraction.length))]
    }
    if (token.kind === 'variable') {
      this.index++
      if (this.variable && this.variable !== token.text) throw new UnsupportedMath('More than one variable')
      this.variable = token.text
      return [ZERO, ONE]
    }
    if (this.take('(')) {
      this.depth++
      if (this.depth > 10) throw new InvalidInput('Nesting exceeds 10 levels')
      const result = this.expression()
      if (!this.take(')')) throw new InvalidInput('Missing closing parenthesis')
      this.depth--
      return result
    }
    throw new InvalidInput('Expected a number, variable, or parenthesis')
  }
}

export function parseMath(input: string): ParsedMath {
  return new Parser(tokenize(input)).parse()
}
