import type { Lesson, SubtopicId } from '../types'

export const LESSONS: Readonly<Record<SubtopicId, Lesson>> = {
  'one-step': {
    subtopicId: 'one-step',
    title: 'One-step equations',
    explanation: 'Undo the operation next to the variable. Apply the same operation to both sides to keep the equation balanced.',
    example: {
      question: 'x+5=12',
      steps: [{ line: 'x=7', hint: 'Subtract 5 from both sides.' }],
    },
  },
  'two-step': {
    subtopicId: 'two-step',
    title: 'Two-step equations',
    explanation: 'First undo the added or subtracted constant, then undo the multiplication or division attached to the variable.',
    example: {
      question: '3x+2=14',
      steps: [
        { line: '3x=12', hint: 'Subtract 2 from both sides.' },
        { line: 'x=4', hint: 'Divide both sides by 3.' },
      ],
    },
  },
  brackets: {
    subtopicId: 'brackets',
    title: 'Equations with brackets',
    explanation: 'Distribute the factor outside the brackets to every term inside, then isolate the variable.',
    example: {
      question: '2(x+3)=14',
      steps: [
        { line: '2x+6=14', hint: 'Multiply x and 3 by 2.' },
        { line: '2x=8', hint: 'Subtract 6 from both sides.' },
        { line: 'x=4', hint: 'Divide both sides by 2.' },
      ],
    },
  },
  'both-sides': {
    subtopicId: 'both-sides',
    title: 'Variables on both sides',
    explanation: 'Move one variable term to the other side by subtracting it from both sides, then isolate the remaining variable.',
    example: {
      question: '5x+2=2x+14',
      steps: [
        { line: '3x+2=14', hint: 'Subtract 2x from both sides.' },
        { line: '3x=12', hint: 'Subtract 2 from both sides.' },
        { line: 'x=4', hint: 'Divide both sides by 3.' },
      ],
    },
  },
}
