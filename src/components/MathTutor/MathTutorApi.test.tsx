import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import MathTutorApi from './MathTutorApi'

vi.mock('./student/MathInput', () => ({
  default: ({ onSubmit }: { onSubmit: (value: string) => Promise<boolean> }) => (
    <button onClick={() => void onSubmit('x=4')}>Submit sample line</button>
  ),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('signs in and submits student working to the server for grading', async () => {
  const assignment = { id: 'assignment', title: 'Algebra', startDate: '2000-01-01', dueDate: '2100-01-01', helpEnabled: true, questionCount: 1 }
  const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
    let data: unknown
    if (input.endsWith('/auth/login')) data = { token: 'test-token', user: { id: 's1', name: 'Student', username: 'student', role: 'student' } }
    else if (input.endsWith('/assignments')) data = [assignment]
    else if (input.endsWith('/actions')) {
      expect(init?.headers).toMatchObject({ Authorization: 'Bearer test-token' })
      expect(JSON.parse(String(init?.body))).toEqual({ action: 'submit', value: 'x=4' })
      data = { verdict: 'final_correct', lines: [{ value: 'x=4', verdict: 'final_correct', source: 'entered' }] }
    } else data = { assignment, question: { prompt: '2x+3=11' }, lines: [] }
    return { ok: true, status: 200, json: async () => data }
  })
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  render(<MemoryRouter><MathTutorApi /></MemoryRouter>)
  await user.type(screen.getByLabelText(/^Username/), 'student')
  await user.type(screen.getByLabelText(/^Password/), 'test-password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await user.click(await screen.findByRole('button', { name: 'Open assignment' }))
  expect(await screen.findByText('Solve: 2x+3=11')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Submit sample line' }))
  expect(await screen.findByText('Question complete.')).toBeTruthy()
})

it('shows authentication errors', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401, json: async () => ({ error: 'Username or password is incorrect.' }) })))
  const user = userEvent.setup()
  render(<MemoryRouter><MathTutorApi /></MemoryRouter>)
  await user.type(screen.getByLabelText(/^Username/), 'student')
  await user.type(screen.getByLabelText(/^Password/), 'wrong')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByText('Username or password is incorrect.')).toBeTruthy()
})
