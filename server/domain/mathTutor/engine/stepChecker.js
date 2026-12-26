"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkStep = checkStep;
const rational_1 = require("./rational");
const parser_1 = require("./parser");
function difference(left, right) {
    const result = Array.from({ length: Math.max(left.length, right.length) }, (_, index) => (0, rational_1.subtract)(left[index] ?? rational_1.ZERO, right[index] ?? rational_1.ZERO));
    while (result.length > 1 && result[result.length - 1].numerator === 0n)
        result.pop();
    return result;
}
function constantComparison(value, operator) {
    switch (operator) {
        case '=': return value === 0;
        case '<': return value < 0;
        case '>': return value > 0;
        case '<=': return value <= 0;
        case '>=': return value >= 0;
    }
}
function solutionSet(parsed) {
    if (!parsed.operator || !parsed.right)
        throw new parser_1.UnsupportedMath('Expected a relation');
    const polynomial = difference(parsed.left, parsed.right);
    if (polynomial.length > 2)
        throw new parser_1.UnsupportedMath('Nonlinear relation');
    const constant = polynomial[0];
    const coefficient = polynomial[1] ?? rational_1.ZERO;
    if (coefficient.numerator === 0n) {
        return { kind: constantComparison((0, rational_1.compare)(constant, rational_1.ZERO), parsed.operator) ? 'all' : 'empty' };
    }
    const value = (0, rational_1.divide)((0, rational_1.negate)(constant), coefficient);
    if (parsed.operator === '=')
        return { kind: 'point', value };
    const less = parsed.operator === '<' || parsed.operator === '<=';
    const reversed = coefficient.numerator < 0n;
    return {
        kind: 'interval',
        value,
        direction: less !== reversed ? 'less' : 'greater',
        inclusive: parsed.operator === '<=' || parsed.operator === '>=',
    };
}
function sameSolutionSet(a, b) {
    if (a.kind === 'all' || a.kind === 'empty')
        return a.kind === b.kind;
    if (a.kind === 'point')
        return b.kind === 'point' && (0, rational_1.compare)(a.value, b.value) === 0;
    return b.kind === 'interval'
        && (0, rational_1.compare)(a.value, b.value) === 0
        && a.direction === b.direction
        && a.inclusive === b.inclusive;
}
function equivalent(question, line) {
    if (question.variable && line.variable && question.variable !== line.variable) {
        throw new parser_1.UnsupportedMath('Different variables');
    }
    if (!question.operator && !line.operator) {
        return difference(question.left, line.left).every((coefficient) => coefficient.numerator === 0n);
    }
    if (!question.operator || !line.operator)
        throw new parser_1.UnsupportedMath('Cannot compare an expression with a relation');
    return sameSolutionSet(solutionSet(question), solutionSet(line));
}
function checkStep(input) {
    let question;
    try {
        question = (0, parser_1.parseMath)(input.question);
    }
    catch (error) {
        if (error instanceof parser_1.UnsupportedMath || error instanceof rational_1.MathLimitExceeded)
            return 'undetermined';
        if (error instanceof parser_1.InvalidInput)
            throw new Error('Invalid question configuration', { cause: error });
        throw error;
    }
    let line;
    try {
        line = (0, parser_1.parseMath)(input.line);
    }
    catch (error) {
        if (error instanceof parser_1.InvalidInput)
            return 'invalid_input';
        if (error instanceof parser_1.UnsupportedMath || error instanceof rational_1.MathLimitExceeded)
            return 'undetermined';
        throw error;
    }
    const parseConfiguredStep = (value) => {
        try {
            return (0, parser_1.parseMath)(value);
        }
        catch (error) {
            if (error instanceof parser_1.InvalidInput || error instanceof parser_1.UnsupportedMath || error instanceof rational_1.MathLimitExceeded) {
                throw new Error('Invalid solution configuration', { cause: error });
            }
            throw error;
        }
    };
    try {
        if (question.signature === line.signature || (input.previousLines ?? []).some((entry) => parseConfiguredStep(entry).signature === line.signature)) {
            return 'no_progress';
        }
        if (!equivalent(question, line))
            return 'incorrect';
        if (parseConfiguredStep(input.finalAnswer).signature === line.signature)
            return 'final_correct';
        if (input.solutionPath.some((entry) => parseConfiguredStep(entry).signature === line.signature))
            return 'on_path';
        return 'valid_off_path';
    }
    catch (error) {
        if (error instanceof parser_1.UnsupportedMath || error instanceof rational_1.MathLimitExceeded)
            return 'undetermined';
        throw error;
    }
}
