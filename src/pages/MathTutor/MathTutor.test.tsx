import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { generateQuestion } from '../../components/MathTutor/content/questions'
import { nextSeed, studentSessions } from '../../components/MathTutor/assignments'
import { calculateMastery, nextDifficulty } from '../../components/MathTutor/engine/mastery'
import { createLocalMathTutorService } from '../../components/MathTutor/services/localMathTutorService'
import type { Assignment, SubtopicId } from '../../components/MathTutor/types'
import MathTutor from './MathTutor'

vi.mock('../../components/MathTutor/student/MathInput', () => ({
  default: ({ disabled, onSubmit }: { disabled: boolean; onSubmit: (value: string) => Promise<boolean> }) => (
    <form onSubmit={(event) => {
      event.preventDefault()
      const field = event.currentTarget.elements.namedItem('line')
      if (field instanceof HTMLInputElement) void onSubmit(field.value).then((accepted) => { if (accepted) field.value = '' })
    }}>
      <label htmlFor="test-math">Your next line</label>
      <input id="test-math" name="line" disabled={disabled} />
      <button type="submit" disabled={disabled}>Submit line</button>
    </form>
  ),
}))

beforeEach(() => localStorage.clear())
afterEach(cleanup)

function CurrentLocation() {
  const location = useLocation()
  return <output data-testid="current-location">{location.pathname}{location.search}</output>
}

describe('Math Tutor phase 0 shell', () => {
  it('opens the teacher workspace from the URL and preserves other query params when switching roles', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/math-tutor?role=teacher&view=reports']}>
        <MathTutor />
        <CurrentLocation />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Teacher dashboard' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Teacher' }).getAttribute('aria-pressed')).toBe('true')

    await user.click(screen.getByRole('button', { name: 'Student' }))

    expect(await screen.findByRole('heading', { name: 'Student workbook' })).toBeTruthy()
    expect(screen.getByTestId('current-location').textContent).toBe('/math-tutor?role=student&view=reports')
  })

  describe('teacher assignments', () => {
    it('opens reports from the class dashboard and returns without changing saved progress', async () => {
      const user = userEvent.setup()
      render(<MemoryRouter initialEntries={['/math-tutor?role=teacher']}><MathTutor /></MemoryRouter>)
      await user.click(await screen.findByRole('button', { name: 'View reports' }))
      expect(screen.getByRole('heading', { name: 'Reports - Sample class' })).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Sample data' }))
      expect(screen.getByText(/separate from your saved progress/)).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Back to dashboard' }))
      expect(screen.getByText('No assignments yet.')).toBeTruthy()
      expect(localStorage.getItem('math-tutor:workbook')).toBeNull()
    })

    it('resumes a check-in, records diagnostic mastery once, and recommends an eligible skill', async () => {
      const user = userEvent.setup()
      const service = createLocalMathTutorService()
      let rendered = render(<MemoryRouter initialEntries={['/math-tutor?view=skills']}><MathTutor /></MemoryRouter>)
      await user.click(await screen.findByRole('button', { name: 'Start or review check-in' }))
      await user.click(screen.getByRole('button', { name: 'Start check-in' }))
      const field = await screen.findByRole('textbox', { name: 'Your next line' })
      await user.type(field, 'x={Enter}')
      expect(await screen.findByText('Could not read this as math. Try again.')).toBeTruthy()
      expect((await service.loadProgress()).progress.checkIns[0].answers).toHaveLength(0)
      await user.clear(field)
      await user.type(field, 'x=1000{Enter}')
      await screen.findByText('1 of 4 answers recorded')

      const answerNext = async (id: SubtopicId) => {
        const current = (await service.loadProgress()).progress
        const request = {
          subtopicId: id,
          difficulty: nextDifficulty(calculateMastery(studentSessions(current, 'demo-student-1', id)).probability),
          seed: nextSeed(current, 'demo-student-1', id),
        }
        await user.type(await screen.findByRole('textbox', { name: 'Your next line' }), `${generateQuestion(request).finalAnswer}{Enter}`)
      }
      await answerNext('two-step')
      await screen.findByText('2 of 4 answers recorded')
      rendered.unmount()
      rendered = render(<MemoryRouter initialEntries={['/math-tutor?view=check-in']}><MathTutor /></MemoryRouter>)
      expect(await screen.findByText('2 of 4 answers recorded')).toBeTruthy()
      await answerNext('brackets')
      await screen.findByText('3 of 4 answers recorded')
      await answerNext('both-sides')
      expect(await screen.findByText(/Recommended: One-step equations/)).toBeTruthy()
      const progress = (await service.loadProgress()).progress
      expect(progress.checkIns[0].answers).toHaveLength(4)
      expect(progress.points.filter((claim) => claim.source === 'check-in')).toHaveLength(4)
      expect(progress.points.every((claim) => claim.completion + claim.accuracy + claim.onTime === 0)).toBe(true)
      expect(calculateMastery(studentSessions(progress, 'demo-student-1', 'one-step')).probability).toBeCloseTo(0.1272727273)
      rendered.unmount()
      render(<MemoryRouter initialEntries={['/math-tutor?view=check-in']}><MathTutor /></MemoryRouter>)
      expect(await screen.findByText(/Recommended: One-step equations/)).toBeTruthy()
      expect(calculateMastery(studentSessions((await service.loadProgress()).progress, 'demo-student-1', 'one-step')).questions).toBe(1)
      await user.click(screen.getByRole('button', { name: 'Practice recommendation' }))
      expect((await screen.findByLabelText('Subtopic') as HTMLSelectElement).value).toBe('one-step')
      await user.click(screen.getByRole('button', { name: 'Teacher' }))
      await user.click(await screen.findByRole('button', { name: 'View reports' }))
      await user.click(screen.getByRole('button', { name: 'Skills' }))
      const rows = within(screen.getByRole('table', { name: 'skills report' })).getAllByRole('row')
      expect(within(rows[1]).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
        'Student A', 'One-step equations', 'starting', 'None', 'Eligible', 'Incorrect',
      ])
    })

    it('opens a textbook worked example and routes to its adaptive practice', async () => {
      const user = userEvent.setup()
      render(<MemoryRouter initialEntries={['/math-tutor']}><MathTutor /></MemoryRouter>)
      await user.click(await screen.findByRole('button', { name: 'Textbook' }))
      await user.selectOptions(await screen.findByLabelText('Subtopic'), 'brackets')
      expect(await screen.findByText(/Worked example: 2\(x\+3\)=14/)).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Practice this subtopic' }))
      expect((await screen.findByLabelText('Subtopic') as HTMLSelectElement).value).toBe('brackets')
    })

    it('assigns a custom question to one student, accepts late work, and shows the result to the teacher', async () => {
      const user = userEvent.setup()
      const question = generateQuestion({ subtopicId: 'one-step', difficulty: 'easy', seed: 0 })
      render(<MemoryRouter initialEntries={['/math-tutor?role=teacher']}><MathTutor /></MemoryRouter>)
      await user.click(await screen.findByRole('button', { name: 'Assign practice' }))
      await user.type(screen.getByLabelText(/Assignment title/), 'Linear task')
      await user.selectOptions(screen.getByLabelText('Practice type'), 'custom')
      await user.click(screen.getByRole('checkbox', { name: 'Student A' }))
      await user.click(screen.getByRole('checkbox', { name: 'Student C' }))
      await user.click(screen.getByRole('checkbox', { name: `${question.prompt} (one-step, easy)` }))
      await user.clear(screen.getByLabelText(/Start date/))
      await user.type(screen.getByLabelText(/Start date/), '2020-01-01')
      await user.clear(screen.getByLabelText(/Due date/))
      await user.type(screen.getByLabelText(/Due date/), '2020-01-02')
      await user.click(screen.getByRole('checkbox', { name: 'Enable hints and lessons' }))
      await user.click(screen.getByRole('button', { name: 'Create assignment' }))
      expect(await screen.findByText('Student B: not started')).toBeTruthy()
      expect(screen.queryByText('Student A: not started')).toBeNull()

      await user.click(screen.getByRole('button', { name: 'Student' }))
      expect(await screen.findByText('No assigned tasks for Student A.')).toBeTruthy()
      await user.selectOptions(screen.getByLabelText('Demo student'), 'demo-student-2')
      await user.click(await screen.findByRole('button', { name: 'Open assignment' }))
      expect(await screen.findByText(/late work accepted/)).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Hint' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Open lesson' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Skip step' })).toBeTruthy()
      await user.type(await screen.findByRole('textbox', { name: 'Your next line' }), `${question.finalAnswer}{Enter}`)
      expect(await screen.findByText(/Assignment complete/)).toBeTruthy()
      expect(screen.getByText('Points this week: 10 (total: 10)')).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Teacher' }))
      expect(await screen.findByText('Student B: complete')).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'View reports' }))
      const activityRows = within(screen.getByRole('table', { name: 'activity report' })).getAllByRole('row')
      expect(within(activityRows[2]).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Student B', '1', '1', '0', '0'])
      await user.click(screen.getByRole('button', { name: 'Tasks' }))
      expect(within(screen.getByRole('table', { name: 'tasks report' })).getByText('complete')).toBeTruthy()
    })

    it('shows future assignments but blocks opening them, including direct links', async () => {
      const assignment: Assignment = {
        id: 'future', title: 'Future task', mode: 'custom', studentIds: ['demo-student-1'],
        startDate: '2999-01-01', dueDate: '2999-01-02', helpEnabled: true, target: 'proficient',
        subtopicIds: [], questions: [{ subtopicId: 'one-step', difficulty: 'easy', seed: 0 }], work: [],
      }
      const service = createLocalMathTutorService()
      const current = await service.loadProgress()
      await service.saveProgress({ ...current.progress, assignments: [assignment] })
      render(<MemoryRouter initialEntries={['/math-tutor?task=future']}><MathTutor /></MemoryRouter>)
      expect(await screen.findByText('Future task - custom')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Available on start date' }).hasAttribute('disabled')).toBe(true)
      expect(screen.queryByRole('heading', { name: 'Future task' })).toBeNull()
    })

    it('completes an adaptive assignment and records the result for the selected student', async () => {
      const assignment: Assignment = {
        id: 'adaptive-task', title: 'Adaptive task', mode: 'adaptive', studentIds: ['demo-student-2'],
        startDate: '2020-01-01', dueDate: '2020-01-02', helpEnabled: false, target: 'developing',
        subtopicIds: ['one-step'], questions: [], work: [],
      }
      const service = createLocalMathTutorService()
      const current = await service.loadProgress()
      await service.saveProgress({ ...current.progress, assignments: [assignment] })
      const user = userEvent.setup()
      render(<MemoryRouter initialEntries={['/math-tutor?student=demo-student-2&task=adaptive-task']}><MathTutor /></MemoryRouter>)
      await user.click(await screen.findByRole('button', { name: 'Start subtopic' }))
      for (let index = 0; index < 2; index++) {
        const saved = await service.loadProgress()
        const attempt = saved.progress.assignments[0].work[0].sessions['one-step']?.attempts[index]
        if (!attempt) throw new Error('Missing adaptive attempt')
        await user.type(await screen.findByRole('textbox', { name: 'Your next line' }), `${generateQuestion(attempt.request).finalAnswer}{Enter}`)
        await screen.findByText(/Question complete/)
        if (index === 0) await user.click(screen.getByRole('button', { name: 'Next question' }))
      }
      expect(await screen.findByText(/Assignment complete/)).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Teacher' }))
      const dashboard = await screen.findByRole('region', { name: 'Teacher dashboard' })
      expect(within(dashboard).getByText('Student B: complete')).toBeTruthy()
    })

    it('uses the latest practice mastery and a fresh question when opening an assignment', async () => {
      const assignment: Assignment = {
        id: 'later-task', title: 'Later task', mode: 'adaptive', studentIds: ['demo-student-1'],
        startDate: '2020-01-01', dueDate: '2020-01-02', helpEnabled: true, target: 'proficient',
        subtopicIds: ['one-step'], questions: [], work: [],
      }
      const service = createLocalMathTutorService()
      const current = await service.loadProgress()
      await service.saveProgress({ ...current.progress, assignments: [assignment] })
      const user = userEvent.setup()
      render(<MemoryRouter initialEntries={['/math-tutor?mode=adaptive&topic=one-step']}><MathTutor /></MemoryRouter>)
      await user.click(await screen.findByRole('button', { name: 'Start adaptive practice' }))
      const question = generateQuestion({ subtopicId: 'one-step', difficulty: 'easy', seed: 0 })
      await user.type(await screen.findByRole('textbox', { name: 'Your next line' }), `${question.finalAnswer}{Enter}`)
      await screen.findByText(/Question complete/)
      await user.click(screen.getByRole('button', { name: 'Open assignment' }))
      await user.click(await screen.findByRole('button', { name: 'Start subtopic' }))
      const saved = await service.loadProgress()
      expect(saved.progress.assignments[0].work[0].sessions['one-step']?.attempts[0].request)
        .toEqual({ subtopicId: 'one-step', difficulty: 'medium', seed: 1 })
    })
  })

  it('defaults to the student workspace when no role is selected', async () => {
    render(
      <MemoryRouter initialEntries={['/math-tutor']}>
        <MathTutor />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Student workbook' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Student' }).getAttribute('aria-pressed')).toBe('true')
  })
})
