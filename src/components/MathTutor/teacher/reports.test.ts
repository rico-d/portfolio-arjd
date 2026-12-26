import { describe, expect, it } from 'vitest'
import { SAMPLE_REPORT_PROGRESS } from '../content/sampleReports'
import { SUBTOPICS, generateQuestion } from '../content/questions'
import { SEED_CLASS } from '../content/seedClass'
import type { WorkbookProgress } from '../types'
import { buildReport, reportCsv } from './reports'

describe('Math Tutor reports', () => {
  it('counts seeded question records and incorrect steps per student', () => {
    const activity = buildReport('activity', SEED_CLASS, SUBTOPICS, SAMPLE_REPORT_PROGRESS)
    expect(activity.rows).toEqual([
      ['Student A', 4, 3, 1, 1],
      ['Student B', 2, 2, 2, 0],
      ['Student C', 0, 0, 0, 0],
    ])
    const insights = buildReport('insights', SEED_CLASS, SUBTOPICS, SAMPLE_REPORT_PROGRESS)
    const question = generateQuestion({ subtopicId: 'one-step', difficulty: 'easy', seed: 0 }).prompt
    expect(insights.rows).toContainEqual(['One-step equations', question, 'x=1000', 2, 2])
    expect(insights.rows.reduce((total, row) => total + Number(row[3]), 0)).toBe(3)
  })

  it('uses adaptive observations for mastery and reports each assigned student', () => {
    const mastery = buildReport('mastery', SEED_CLASS, SUBTOPICS, SAMPLE_REPORT_PROGRESS)
    expect(mastery.rows).toContainEqual(['One-step equations', 'Student A', 87, 'developing', 2, 0])
    expect(mastery.rows).toContainEqual(['One-step equations', 'Student B', 13, 'starting', 1, 0])
    expect(mastery.rows).toContainEqual(['Two-step equations', 'Student A', 20, 'starting', 0, 0])
    expect(mastery.rows).toHaveLength(12)
    const tasks = buildReport('tasks', SEED_CLASS, SUBTOPICS, SAMPLE_REPORT_PROGRESS)
    expect(tasks.rows).toHaveLength(5)
    expect(tasks.rows).toContainEqual(['Sample equations', 'custom', 'Student C', '2024-01-01', '2024-01-31', 'not started'])
    expect(tasks.rows).toContainEqual(['Sample adaptive practice', 'adaptive', 'Student A', '2024-01-01', '2024-01-31', 'complete'])
    expect(tasks.rows).toContainEqual(['Sample adaptive practice', 'adaptive', 'Student B', '2024-01-01', '2024-01-31', 'in progress'])
  })

  it('does not attribute anonymous sample practice to a student', () => {
    const progress: WorkbookProgress = {
      version: 5, adaptive: [], assignments: [], checkIns: [], points: [],
      questions: { example: [{ value: 'x=1', verdict: 'final_correct', source: 'entered' }] },
    }
    expect(buildReport('activity', SEED_CLASS, SUBTOPICS, progress).rows.every((row) => row.slice(1).every((value) => value === 0))).toBe(true)
    expect(buildReport('insights', SEED_CLASS, SUBTOPICS, progress).rows).toEqual([])
    expect(buildReport('tasks', SEED_CLASS, SUBTOPICS, progress).rows).toEqual([])
  })

  it('escapes CSV quotes and newlines and neutralizes spreadsheet formulas', () => {
    const csv = reportCsv({
      columns: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      rows: [['=1+1', ' \t+SUM(A1)', '@cmd', '-value', 'A "quote",\nline', -3, '\ttext']],
    })
    expect(csv).toBe('"A","B","C","D","E","F","G"\r\n"\'=1+1","\' \t+SUM(A1)","\'@cmd","\'-value","A ""quote"",\nline","-3","\'\ttext"')
  })
})
