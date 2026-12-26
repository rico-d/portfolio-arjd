import { cleanup, render, screen, waitForElementToBeRemoved, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLocalMathTutorService } from '../services/localMathTutorService'
import type { MathTutorService } from '../services/MathTutorService'
import type { AdaptiveAttempt, WorkbookProgress } from '../types'
import Workbook from './Workbook'

vi.mock('./MathInput', () => ({
  default: ({ disabled, onSubmit }: { disabled: boolean; onSubmit: (value: string) => Promise<boolean> }) => (
    <form onSubmit={(event) => {
      event.preventDefault()
      const field = event.currentTarget.elements.namedItem('line')
      if (field instanceof HTMLInputElement) {
        void onSubmit(field.value).then((accepted) => { if (accepted) field.value = '' })
      }
    }}>
      <label htmlFor="test-math-input">Your next line</label>
      <input id="test-math-input" name="line" disabled={disabled} />
      <button type="submit" disabled={disabled}>Submit line</button>
    </form>
  ),
}))

beforeEach(() => localStorage.clear())
afterEach(cleanup)

function serviceWithExample(): MathTutorService {
  const service = createLocalMathTutorService()
  return {
    ...service,
    async getQuestion(request) {
      return {
        ...request,
        id: `example:${request.seed}`,
        prompt: '2x+3=11',
        steps: [
          { line: '2x=8', hint: 'Subtract 3 from both sides.' },
          { line: 'x=4', hint: 'Divide both sides by 2.' },
        ],
        finalAnswer: 'x=4',
      }
    },
  }
}

function renderWorkbook(service = serviceWithExample(), url = '/math-tutor?role=student&view=workbook&question=1') {
  return render(<MemoryRouter initialEntries={[url]}><Workbook service={service} /></MemoryRouter>)
}

describe('student workbook', () => {
  it('solves the same question by two keyboard-only paths', async () => {
    const user = userEvent.setup()
    renderWorkbook()
    const field = await screen.findByRole('textbox', { name: 'Your next line' })
    field.focus()
    await user.keyboard('2x=8{Enter}')
    expect(await screen.findByText(/2x=8/)).toBeTruthy()
    await user.keyboard('x=4{Enter}')
    expect(await screen.findByText(/Question complete/)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Reset demo' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    expect(screen.getByText(/Question complete/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Reset demo' }))
    await user.click(screen.getByRole('button', { name: 'Reset progress' }))
    const resetField = await screen.findByRole('textbox', { name: 'Your next line' })
    resetField.focus()
    await user.keyboard('4x=16{Enter}')
    expect(await screen.findAllByText(/Correct step - a different path/)).not.toHaveLength(0)
    await user.keyboard('x=4{Enter}')
    expect(await screen.findByText(/Question complete/)).toBeTruthy()
  })

  describe('adaptive practice', () => {
    it('moves a strong learner to harder questions and does not regrade revisits', async () => {
      const user = userEvent.setup()
      const service = serviceWithExample()
      renderWorkbook(service)
      await screen.findByRole('textbox', { name: 'Your next line' })
      await user.click(screen.getByRole('button', { name: 'Adaptive practice' }))
      await user.click(await screen.findByRole('button', { name: 'Start adaptive practice' }))

      for (const [index, difficulty] of ['easy', 'medium', 'hard', 'hard'].entries()) {
        expect(await screen.findByText(`Difficulty: ${difficulty}`)).toBeTruthy()
        await user.type(await screen.findByRole('textbox', { name: 'Your next line' }), 'x=4{Enter}')
        await screen.findByText(/Question complete/)
        if (index < 3) await user.click(screen.getByRole('button', { name: 'Next' }))
      }

      expect(await screen.findByText(/Target reached/)).toBeTruthy()
      expect(screen.getByText(/proficient \(4 questions\)/)).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Question 1, complete' }))
      expect(screen.getByText(/proficient \(4 questions\)/)).toBeTruthy()
      await user.selectOptions(screen.getByLabelText('Target for a new session'), 'mastered')
      await user.click(screen.getByRole('button', { name: 'Start another session' }))
      for (let index = 0; index < 2; index++) {
        expect(await screen.findByText('Difficulty: hard')).toBeTruthy()
        await user.type(await screen.findByRole('textbox', { name: 'Your next line' }), 'x=4{Enter}')
        await screen.findByText(/Question complete/)
        if (index === 0) await user.click(screen.getByRole('button', { name: 'Next' }))
      }
      expect(await screen.findByText(/mastered \(6 questions\)/)).toBeTruthy()
      await user.selectOptions(screen.getByLabelText('Review session'), '1')
      expect(screen.getByText(/mastered \(6 questions\)/)).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Practice again' }))
      expect(await screen.findByText('Difficulty: hard')).toBeTruthy()
      expect(await screen.findByRole('textbox', { name: 'Your next line' })).toBeTruthy()
      const saved = await service.loadProgress()
      expect(saved.progress.adaptive[0].sessions.map((item) => item.attempts.length)).toEqual([4, 2, 1])
    })

    it('persists hint use and treats an incorrect line as an incorrect observation', async () => {
      const user = userEvent.setup()
      const service = serviceWithExample()
      renderWorkbook(service, '/math-tutor?role=student&mode=adaptive&topic=two-step')
      await user.click(await screen.findByRole('button', { name: 'Start adaptive practice' }))
      await user.click(await screen.findByRole('button', { name: 'Hint' }))
      expect((await service.loadProgress()).progress.adaptive[0].sessions[0].attempts[0].hintUsed).toBe(true)

      const field = screen.getByRole('textbox', { name: 'Your next line' })
      await user.type(field, 'x=7{Enter}')
      await screen.findByText('1 incorrect line is hidden.')
      await user.type(field, 'x=4{Enter}')
      await screen.findByText(/Question complete/)
      expect(screen.getByText(/Estimated mastery: 13% - starting \(1 questions\)/)).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Next' }))
      expect(await screen.findByText('Difficulty: easy')).toBeTruthy()
      expect((await service.loadProgress()).progress.adaptive[0].sessions[0].attempts[0].lines).toHaveLength(2)
      await user.selectOptions(screen.getByLabelText('Subtopic'), 'brackets')
      expect(screen.getByText(/Estimated mastery: 20% - starting \(0 questions\)/)).toBeTruthy()
      await user.selectOptions(screen.getByLabelText('Subtopic'), 'two-step')
      expect(screen.getByText(/Estimated mastery: 13% - starting \(1 questions\)/)).toBeTruthy()
    })

    it('counts a skipped step as an incorrect mastery observation', async () => {
      const user = userEvent.setup()
      renderWorkbook(serviceWithExample(), '/math-tutor?mode=adaptive&topic=two-step')
      await user.click(await screen.findByRole('button', { name: 'Start adaptive practice' }))
      await user.click(await screen.findByRole('button', { name: 'Skip step' }))
      await screen.findByText(/revealed by skip/)
      await user.type(screen.getByRole('textbox', { name: 'Your next line' }), 'x=4{Enter}')
      await screen.findByText(/Question complete/)
      expect(screen.getByText(/Estimated mastery: 13% - starting \(1 questions\)/)).toBeTruthy()
    })

    it('does not penalize unreadable input and applies the hinted guess rate', async () => {
      const user = userEvent.setup()
      renderWorkbook(serviceWithExample(), '/math-tutor?mode=adaptive&topic=two-step')
      await user.click(await screen.findByRole('button', { name: 'Start adaptive practice' }))
      await user.click(await screen.findByRole('button', { name: 'Hint' }))
      const field = screen.getByRole('textbox', { name: 'Your next line' })
      await user.type(field, 'x={Enter}')
      await screen.findByText('Could not read this as math')
      await user.type(field, 'x=4{Enter}')
      await screen.findByText(/Question complete/)
      expect(screen.getByText(/Estimated mastery: 49% - starting \(1 questions\)/)).toBeTruthy()
    })

    it('shows needs help after 15 completed unsuccessful questions', async () => {
      const service = serviceWithExample()
      const attempts: AdaptiveAttempt[] = Array.from({ length: 15 }, (_, seed) => ({
        request: { subtopicId: 'two-step', difficulty: 'easy', seed },
        hintUsed: false,
        lines: [
          { value: 'x=7', verdict: 'incorrect', source: 'entered' },
          { value: 'x=4', verdict: 'final_correct', source: 'entered' },
        ],
      }))
      const progress: WorkbookProgress = {
        version: 5,
        questions: {},
        adaptive: [{ studentId: 'demo-student-1', subtopicId: 'two-step', sessions: [{ target: 'proficient', attempts }] }],
        assignments: [],
        checkIns: [],
        points: [],
      }
      await service.saveProgress(progress)
      renderWorkbook(service, '/math-tutor?mode=adaptive&topic=two-step&question=15')
      expect(await screen.findByText(/Needs help:.*15 questions/)).toBeTruthy()
      expect((await screen.findByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true)
      expect(screen.getByRole('button', { name: 'Start another session' })).toBeTruthy()
    })
  })

  it('tracks skipped steps, hints and hidden incorrect lines across revisits', async () => {
    const user = userEvent.setup()
    const service = serviceWithExample()
    renderWorkbook(service)
    const field = await screen.findByRole('textbox', { name: 'Your next line' })
    await user.type(field, 'x=7{Enter}')
    expect(await screen.findByText('1 incorrect line is hidden.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Show incorrect lines' }))
    expect(screen.getByText(/x=7/)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Hint' }))
    expect(screen.getByText(/Subtract 3 from both sides.*No penalty/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Skip step' }))
    expect(await screen.findByText(/revealed by skip/)).toBeTruthy()
    expect(screen.getByText(/counts against this question/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Question 2' }))
    await user.click(screen.getByRole('button', { name: 'Question 1' }))
    expect(screen.getByText(/revealed by skip/)).toBeTruthy()
    expect((await service.loadProgress()).progress.questions['example:0'][1].source).toBe('skipped')
  })

  it('supports completing by skipping, opening lessons, and question-bar controls', async () => {
    const user = userEvent.setup()
    renderWorkbook()
    await screen.findByRole('textbox', { name: 'Your next line' })
    await user.click(screen.getByRole('button', { name: 'Skip step' }))
    await screen.findByText(/revealed by skip/)
    await user.click(screen.getByRole('button', { name: 'Skip step' }))
    expect(await screen.findByText(/Question complete/)).toBeTruthy()
    expect(screen.getByText(/Practice completion: 1 of 5/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Open lesson' }))
    expect(within(screen.getByRole('complementary', { name: 'Lesson' })).getByText(/Worked example/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Hide question bar' }))
    expect(screen.queryByRole('navigation', { name: 'Practice questions' })).toBeNull()
  })

  it('reports corrupt progress and allows a fresh start', async () => {
    localStorage.setItem('math-tutor:workbook', 'invalid')
    renderWorkbook()
    expect(await screen.findByText(/Saved demo progress is invalid/)).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Your next line' })).toBeTruthy()
  })
})
