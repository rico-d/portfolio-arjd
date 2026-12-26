import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { SUBTOPICS } from '../content/questions'
import { SEED_CLASS } from '../content/seedClass'
import type { WorkbookProgress } from '../types'
import TeacherReports from './TeacherReports'

afterEach(cleanup)

describe('teacher reports', () => {
  it('switches between isolated sample and local reports and displays skills', async () => {
    const user = userEvent.setup()
    const progress: WorkbookProgress = { version: 5, questions: {}, adaptive: [], assignments: [], checkIns: [], points: [] }
    render(<TeacherReports demoClass={SEED_CLASS} subtopics={SUBTOPICS} progress={progress} onBack={() => {}} />)
    let rows = within(screen.getByRole('table', { name: 'activity report' })).getAllByRole('row')
    expect(within(rows[1]).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Student A', '0', '0', '0', '0'])
    await user.click(screen.getByRole('button', { name: 'Sample data' }))
    expect(screen.getByText(/separate from your saved progress/)).toBeTruthy()
    rows = within(screen.getByRole('table', { name: 'activity report' })).getAllByRole('row')
    expect(within(rows[1]).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Student A', '4', '3', '1', '1'])
    expect(progress.assignments).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Tasks' }))
    expect(within(screen.getByRole('table', { name: 'tasks report' })).getAllByRole('row')).toHaveLength(6)
    expect(screen.getByRole('button', { name: 'Export tasks CSV' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Skills' }))
    expect(within(screen.getByRole('table', { name: 'skills report' })).getAllByRole('row')).toHaveLength(13)
    expect(screen.getByRole('button', { name: 'Export skills CSV' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Local progress' }))
    await user.click(screen.getByRole('button', { name: 'Tasks' }))
    expect(screen.getByText('No data for this report.')).toBeTruthy()
  })
})
