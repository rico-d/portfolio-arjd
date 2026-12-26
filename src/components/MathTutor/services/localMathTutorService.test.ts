import { beforeEach, describe, expect, it } from 'vitest'
import type { WorkbookProgress } from '../types'
import { createLocalMathTutorService } from './localMathTutorService'
import { SAMPLE_REPORT_PROGRESS } from '../content/sampleReports'
import { legacyClaims } from '../points'

const STORAGE_KEY = 'math-tutor:workbook'

beforeEach(() => localStorage.clear())

describe('local Math Tutor service', () => {
  it('saves and restores versioned progress, including skipped lines', async () => {
    const progress: WorkbookProgress = {
      version: 5,
      questions: { 'two-step:easy:0': [{ value: 'x=2', verdict: 'final_correct', source: 'skipped' }] },
      adaptive: [],
      assignments: [],
      checkIns: [],
      points: [],
    }
    const service = createLocalMathTutorService()
    expect((await service.saveProgress(progress)).warning).toBeUndefined()
    expect((await createLocalMathTutorService().loadProgress()).progress).toEqual(progress)
    expect((await service.resetProgress()).progress.questions).toEqual({})
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it.each(['{broken', '{"version":3,"questions":{}}', '{"version":1,"questions":{"x":[{}]}}', '{"version":2,"questions":{},"adaptive":[{}]}'])(
    'reports invalid stored progress without silently overwriting it',
    async (raw) => {
      localStorage.setItem(STORAGE_KEY, raw)
      const loaded = await createLocalMathTutorService().loadProgress()
      expect(loaded.progress.questions).toEqual({})
      expect(loaded.warning).toMatch(/invalid|unsupported/)
      expect(localStorage.getItem(STORAGE_KEY)).toBe(raw)
    },
  )

  it('reports inaccessible storage and keeps unsaved progress in memory', async () => {
    const service = createLocalMathTutorService(() => { throw new Error('Storage blocked') })
    expect((await service.loadProgress()).warning).toMatch(/unavailable/)
    const progress: WorkbookProgress = {
      version: 5,
      questions: { example: [{ value: 'x=1', verdict: 'final_correct', source: 'entered' }] },
      adaptive: [],
      assignments: [],
      checkIns: [],
      points: [],
    }
    expect((await service.saveProgress(progress)).warning).toMatch(/session only/)
    expect((await service.loadProgress()).progress).toEqual(progress)
    expect((await service.resetProgress()).warning).toMatch(/session only/)
  })

  it('migrates version 1 fixed-practice progress without creating mastery observations', async () => {
    const questions = { example: [{ value: 'x=1', verdict: 'final_correct', source: 'entered' }] }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, questions }))
    const result = await createLocalMathTutorService().loadProgress()
    expect(result.progress).toEqual({ version: 5, questions, adaptive: [], assignments: [], checkIns: [], points: [] })
    expect(result.warning).toBeUndefined()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '')).toEqual(result.progress)
  })

  it('migrates version 2 progress without losing adaptive sessions', async () => {
    const adaptive = [{
      studentId: 'demo-student-1',
      subtopicId: 'one-step',
      sessions: [{ target: 'proficient', attempts: [{ request: { subtopicId: 'one-step', difficulty: 'easy', seed: 2 }, hintUsed: true, lines: [] }] }],
    }]
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, questions: { example: [] }, adaptive }))
    const result = await createLocalMathTutorService().loadProgress()
    expect(result.progress).toEqual({ version: 5, questions: { example: [] }, adaptive, assignments: [], checkIns: [], points: [] })
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '')).toEqual(result.progress)
  })

  it('migrates version 3 assignments and rejects invalid diagnostic answers', async () => {
    const oldProgress = { version: 3, questions: SAMPLE_REPORT_PROGRESS.questions, adaptive: SAMPLE_REPORT_PROGRESS.adaptive, assignments: SAMPLE_REPORT_PROGRESS.assignments }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(oldProgress))
    const service = createLocalMathTutorService()
    const result = await service.loadProgress()
    expect(result.progress).toEqual({ ...SAMPLE_REPORT_PROGRESS, checkIns: [], points: legacyClaims(SAMPLE_REPORT_PROGRESS) })
    const invalid: WorkbookProgress = {
      ...result.progress,
      checkIns: [{
        id: 'invalid', studentId: 'demo-student-1', startedAt: '2024-01-01T00:00:00.000Z',
        answers: [{
          request: { subtopicId: 'one-step', difficulty: 'easy', seed: 10 },
          line: { value: 'x=', verdict: 'invalid_input', source: 'entered' },
          answeredAt: '2024-01-01T00:00:01.000Z',
        }],
      }],
    }
    await expect(service.saveProgress(invalid)).rejects.toThrow('Invalid workbook progress')
    expect((await service.loadProgress()).progress).toEqual(result.progress)
  })

  it('migrates version 4 check-ins and reserves historical completions without points', async () => {
    const old = {
      version: 4, questions: SAMPLE_REPORT_PROGRESS.questions, adaptive: SAMPLE_REPORT_PROGRESS.adaptive,
      assignments: SAMPLE_REPORT_PROGRESS.assignments,
      checkIns: [{
        id: 'existing', studentId: 'demo-student-1', startedAt: '2024-01-01T00:00:00.000Z',
        answers: [{
          request: { subtopicId: 'one-step', difficulty: 'easy', seed: 9 },
          line: { value: 'x=1000', verdict: 'incorrect', source: 'entered' },
          answeredAt: '2024-01-01T00:00:01.000Z',
        }],
      }],
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(old))
    const saved = await createLocalMathTutorService().loadProgress()
    expect(saved.progress.checkIns).toEqual(old.checkIns)
    expect(saved.progress.assignments).toEqual(old.assignments)
    expect(saved.progress.points.length).toBeGreaterThan(0)
    expect(saved.progress.points.every((claim) => claim.source === 'legacy' && claim.earnedAt === null)).toBe(true)
    expect((await createLocalMathTutorService().loadProgress()).progress).toEqual(saved.progress)
  })

  it('keeps migrated progress in memory and warns if storage rejects the migration', async () => {
    const raw = JSON.stringify({ version: 1, questions: { example: [] } })
    const storage: Storage = {
      length: 1,
      getItem: () => raw,
      setItem: () => { throw new Error('Storage blocked') },
      removeItem: () => { throw new Error('Storage blocked') },
      clear: () => { throw new Error('Storage blocked') },
      key: () => STORAGE_KEY,
    }
    const service = createLocalMathTutorService(() => storage)
    const result = await service.loadProgress()
    expect(result.progress).toEqual({ version: 5, questions: { example: [] }, adaptive: [], assignments: [], checkIns: [], points: [] })
    expect(result.warning).toMatch(/session only/)
    expect((await service.loadProgress()).progress).toEqual(result.progress)
  })

  it('returns independent sample content and rejects unknown lessons', async () => {
    const service = createLocalMathTutorService()
    const first = await service.getClass()
    first.students.length = 0
    expect((await service.getClass()).students.length).toBeGreaterThan(0)
    expect((await service.getLesson('two-step')).subtopicId).toBe('two-step')
    await expect(service.getLesson('unknown' as never)).rejects.toThrow('Unknown subtopic')
  })
})
