"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ONE = exports.ZERO = exports.MathLimitExceeded = void 0;
exports.rational = rational;
exports.add = add;
exports.negate = negate;
exports.subtract = subtract;
exports.multiply = multiply;
exports.divide = divide;
exports.compare = compare;
class MathLimitExceeded extends Error {
}
exports.MathLimitExceeded = MathLimitExceeded;
function gcd(a, b) {
    let left = a < 0n ? -a : a;
    let right = b < 0n ? -b : b;
    while (right !== 0n) {
        const remainder = left % right;
        left = right;
        right = remainder;
    }
    return left;
}
function rational(numerator, denominator = 1n) {
    if (denominator === 0n)
        throw new RangeError('Division by zero');
    if ((numerator < 0n ? -numerator : numerator) >> 4096n || (denominator < 0n ? -denominator : denominator) >> 4096n) {
        throw new MathLimitExceeded('Number exceeds the computation limit');
    }
    const sign = denominator < 0n ? -1n : 1n;
    const divisor = gcd(numerator, denominator);
    return {
        numerator: sign * numerator / divisor,
        denominator: sign * denominator / divisor,
    };
}
exports.ZERO = rational(0n);
exports.ONE = rational(1n);
function add(a, b) {
    return rational(a.numerator * b.denominator + b.numerator * a.denominator, a.denominator * b.denominator);
}
function negate(value) {
    return rational(-value.numerator, value.denominator);
}
function subtract(a, b) {
    return add(a, negate(b));
}
function multiply(a, b) {
    return rational(a.numerator * b.numerator, a.denominator * b.denominator);
}
function divide(a, b) {
    return rational(a.numerator * b.denominator, a.denominator * b.numerator);
}
function compare(a, b) {
    const difference = a.numerator * b.denominator - b.numerator * a.denominator;
    return difference < 0n ? -1 : difference > 0n ? 1 : 0;
}
