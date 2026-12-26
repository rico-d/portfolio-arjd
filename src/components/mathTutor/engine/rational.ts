export interface Rational {
  numerator: bigint
  denominator: bigint
}

export class MathLimitExceeded extends Error {}

function gcd(a: bigint, b: bigint): bigint {
  let left = a < 0n ? -a : a
  let right = b < 0n ? -b : b
  while (right !== 0n) {
    const remainder = left % right
    left = right
    right = remainder
  }
  return left
}

export function rational(numerator: bigint, denominator = 1n): Rational {
  if (denominator === 0n) throw new RangeError('Division by zero')
  if ((numerator < 0n ? -numerator : numerator) >> 4096n || (denominator < 0n ? -denominator : denominator) >> 4096n) {
    throw new MathLimitExceeded('Number exceeds the computation limit')
  }
  const sign = denominator < 0n ? -1n : 1n
  const divisor = gcd(numerator, denominator)
  return {
    numerator: sign * numerator / divisor,
    denominator: sign * denominator / divisor,
  }
}

export const ZERO = rational(0n)
export const ONE = rational(1n)

export function add(a: Rational, b: Rational): Rational {
  return rational(a.numerator * b.denominator + b.numerator * a.denominator, a.denominator * b.denominator)
}

export function negate(value: Rational): Rational {
  return rational(-value.numerator, value.denominator)
}

export function subtract(a: Rational, b: Rational): Rational {
  return add(a, negate(b))
}

export function multiply(a: Rational, b: Rational): Rational {
  return rational(a.numerator * b.numerator, a.denominator * b.denominator)
}

export function divide(a: Rational, b: Rational): Rational {
  return rational(a.numerator * b.denominator, a.denominator * b.numerator)
}

export function compare(a: Rational, b: Rational): number {
  const difference = a.numerator * b.denominator - b.numerator * a.denominator
  return difference < 0n ? -1 : difference > 0n ? 1 : 0
}
