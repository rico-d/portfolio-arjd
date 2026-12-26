import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import MigrationTool from './MigrationTool'

afterEach(cleanup)

it('navigates home from the migration tool header', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/migration-tool']}>
      <Routes>
        <Route path="/migration-tool" element={<MigrationTool />} />
        <Route path="/" element={<h1>Portfolio Home</h1>} />
      </Routes>
    </MemoryRouter>,
  )

  await user.click(screen.getByRole('button', { name: 'Back to Home' }))

  expect(screen.getByRole('heading', { name: 'Portfolio Home' })).toBeTruthy()
})
