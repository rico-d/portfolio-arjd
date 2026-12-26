import type { DemoClass, Lesson, ProgressResult, Question, QuestionRequest, Subtopic, SubtopicId, WorkbookProgress } from '../types'

export interface MathTutorService {
  getSubtopics(): Promise<readonly Subtopic[]>
  getLesson(subtopicId: SubtopicId): Promise<Lesson>
  getClass(): Promise<DemoClass>
  getQuestion(request: QuestionRequest): Promise<Question>
  loadProgress(): Promise<ProgressResult>
  saveProgress(progress: WorkbookProgress): Promise<ProgressResult>
  resetProgress(): Promise<ProgressResult>
}
