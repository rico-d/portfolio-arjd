import { generateQuestion } from './questions'
import type { AdaptiveAttempt, QuestionRequest, WorkbookLine, WorkbookProgress } from '../types'

const customOne: QuestionRequest = { subtopicId: 'one-step', difficulty: 'easy', seed: 0 }
const customTwo: QuestionRequest = { subtopicId: 'two-step', difficulty: 'easy', seed: 1 }
const firstQuestion = generateQuestion(customOne)
const secondQuestion = generateQuestion(customTwo)

const wrong: WorkbookLine = { value: 'x=1000', verdict: 'incorrect', source: 'entered' }
const finish = (request: QuestionRequest): WorkbookLine => ({
  value: generateQuestion(request).finalAnswer, verdict: 'final_correct', source: 'entered',
})
const practiceAttempt = (seed: number, difficulty: 'easy' | 'medium', incorrect = false): AdaptiveAttempt => {
  const request: QuestionRequest = { subtopicId: 'one-step', difficulty, seed }
  return { request, hintUsed: false, lines: [...(incorrect ? [wrong] : []), finish(request)] }
}

// This dataset is used only by the reports preview and is never saved as student progress.
export const SAMPLE_REPORT_PROGRESS: WorkbookProgress = {
  version: 5,
  questions: {},
  adaptive: [],
  checkIns: [],
  points: [],
  assignments: [
    {
      id: 'report-sample-custom',
      title: 'Sample equations',
      mode: 'custom',
      studentIds: ['demo-student-1', 'demo-student-2', 'demo-student-3'],
      startDate: '2024-01-01',
      dueDate: '2024-01-31',
      helpEnabled: true,
      target: 'proficient',
      subtopicIds: [],
      questions: [customOne, customTwo],
      work: [
        {
          studentId: 'demo-student-1',
          questions: {
            [firstQuestion.id]: [wrong, finish(customOne)],
            [secondQuestion.id]: [{ value: secondQuestion.steps[0].line, verdict: 'on_path', source: 'skipped' }],
          },
          sessions: {},
        },
        { studentId: 'demo-student-2', questions: { [firstQuestion.id]: [wrong, finish(customOne)] }, sessions: {} },
      ],
    },
    {
      id: 'report-sample-adaptive',
      title: 'Sample adaptive practice',
      mode: 'adaptive',
      studentIds: ['demo-student-1', 'demo-student-2'],
      startDate: '2024-01-01',
      dueDate: '2024-01-31',
      helpEnabled: true,
      target: 'developing',
      subtopicIds: ['one-step'],
      questions: [],
      work: [
        {
          studentId: 'demo-student-1', questions: {},
          sessions: { 'one-step': { target: 'developing', startedAt: '2024-01-01T00:00:00.000Z', attempts: [practiceAttempt(1, 'easy'), practiceAttempt(2, 'medium')] } },
        },
        {
          studentId: 'demo-student-2', questions: {},
          sessions: { 'one-step': { target: 'developing', startedAt: '2024-01-01T00:00:00.000Z', attempts: [practiceAttempt(1, 'easy', true)] } },
        },
      ],
    },
  ],
}
