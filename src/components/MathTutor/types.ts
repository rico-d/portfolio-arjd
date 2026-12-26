import type { StepVerdict } from './engine/stepChecker'

export type SubtopicId = 'one-step' | 'two-step' | 'brackets' | 'both-sides'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type MasteryTarget = 'developing' | 'proficient' | 'mastered'
export type MasteryLevel = 'starting' | MasteryTarget

export interface Subtopic {
  id: SubtopicId
  title: string
}

export interface SolutionStep {
  line: string
  hint: string
}

export interface QuestionRequest {
  subtopicId: SubtopicId
  difficulty: Difficulty
  seed: number
}

export interface Question extends QuestionRequest {
  id: string
  prompt: string
  steps: SolutionStep[]
  finalAnswer: string
}

export interface Lesson {
  subtopicId: SubtopicId
  title: string
  explanation: string
  example: {
    question: string
    steps: SolutionStep[]
  }
}

export interface DemoStudent {
  id: string
  name: string
}

export interface DemoClass {
  id: string
  name: string
  students: DemoStudent[]
}

export interface WorkbookLine {
  value: string
  verdict: StepVerdict
  source: 'entered' | 'skipped'
}

export interface AdaptiveAttempt {
  request: QuestionRequest
  hintUsed: boolean
  lines: WorkbookLine[]
}

export interface AdaptiveSession {
  target: MasteryTarget
  attempts: AdaptiveAttempt[]
  startedAt?: string
}

export interface AdaptiveTrack {
  studentId: string
  subtopicId: SubtopicId
  sessions: AdaptiveSession[]
}

export interface AssignmentWork {
  studentId: string
  questions: Record<string, WorkbookLine[]>
  sessions: Partial<Record<SubtopicId, AdaptiveSession>>
}

export interface Assignment {
  id: string
  title: string
  mode: 'custom' | 'adaptive'
  studentIds: string[]
  startDate: string
  dueDate: string
  helpEnabled: boolean
  target: MasteryTarget
  subtopicIds: SubtopicId[]
  questions: QuestionRequest[]
  work: AssignmentWork[]
}

export interface CheckInAnswer {
  request: QuestionRequest
  line: WorkbookLine
  answeredAt: string
}

export interface CheckIn {
  id: string
  studentId: string
  startedAt: string
  answers: CheckInAnswer[]
}

export interface PointsClaim {
  studentId: string
  request: QuestionRequest
  earnedAt: string | null
  source: 'practice' | 'assignment' | 'check-in' | 'legacy'
  completion: 0 | 6
  accuracy: 0 | 4
  onTime: 0 | 10
}

export interface WorkbookProgress {
  version: 5
  questions: Record<string, WorkbookLine[]>
  adaptive: AdaptiveTrack[]
  assignments: Assignment[]
  checkIns: CheckIn[]
  points: PointsClaim[]
}

export interface ProgressResult {
  progress: WorkbookProgress
  warning?: string
}

