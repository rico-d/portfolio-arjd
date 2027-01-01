import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Home from './Home'

vi.mock('@mui/icons-material', () => {
  const MockIcon = () => null
  return {
    AccountBalance: MockIcon,
    Code: MockIcon,
    Description: MockIcon,
    Email: MockIcon,
    ExpandMore: MockIcon,
    GitHub: MockIcon,
    House: MockIcon,
    LinkedIn: MockIcon,
    LocationOn: MockIcon,
    Menu: MockIcon,
    OpenInNew: MockIcon,
    People: MockIcon,
    Person: MockIcon,
    School: MockIcon,
    ShoppingCart: MockIcon,
    SwapHoriz: MockIcon,
    VerifiedUser: MockIcon,
    Work: MockIcon,
  }
})

afterEach(cleanup)

describe('Home portfolio navigation and sections', () => {
  it('groups every portfolio sample under one dropdown', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /Portfolio Sample/ }))

    const menu = await screen.findByRole('menu')
    expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Worker Management System',
      'Full-Stack E-Commerce Platform',
      'Loan Origination & Approval',
      'Document Intake',
      'Ledger Bridge Migration Demo',
      'Housing Admin Dashboard',
      'Math Tutor',
      "Rico's Hotel",
      'Omorson Industrial Corporation',
    ])
  })

  it('shows the README screenshots in the portfolio sample cards', () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    )

    const portfolio = screen.getByRole('region', { name: 'Portfolio Samples' })
    const cards = within(portfolio).getAllByRole('article')
    expect(cards).toHaveLength(9)
    for (const card of cards) {
      expect(within(card).getByRole('img', { name: /screenshot$/ })).toBeTruthy()
      expect(within(card).getByRole('button', { name: /^Open/ })).toBeTruthy()
    }
    expect(within(portfolio).getByRole('img', { name: "Rico's Hotel screenshot" }).getAttribute('src'))
      .toBe('/screenshots/ricos-hotel-1440x1080.png')
    expect(within(portfolio).getByRole('img', { name: 'Omorson Industrial Corporation screenshot' }).getAttribute('src'))
      .toBe('/screenshots/omorson-1440x1080.png')
    expect(screen.queryByRole('region', { name: 'Project Gallery' })).toBeNull()
  })

  it('navigates to the Math Tutor sample', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <Home />
        <CurrentLocation />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Open Math Tutor' }))

    expect(screen.getByTestId('current-location').textContent).toBe('/math-tutor')
  })

  it("navigates to the Rico's Hotel sample", async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <Home />
        <CurrentLocation />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: "Open Rico's Hotel" }))

    expect(screen.getByTestId('current-location').textContent).toBe('/ricos-hotel')
  })

  it('navigates to the Omorson sample', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <Home />
        <CurrentLocation />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Open Omorson' }))

    expect(screen.getByTestId('current-location').textContent).toBe('/omorson')
  })

  it('starts About Me and Bio / CV collapsed', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    )

    const aboutSummary = screen.getByRole('button', { name: 'About Me' })
    const bioSummary = screen.getByRole('button', { name: 'Bio / Curriculum Vitae' })
    expect(aboutSummary.getAttribute('aria-expanded')).toBe('false')
    expect(bioSummary.getAttribute('aria-expanded')).toBe('false')

    await user.click(aboutSummary)
    expect(aboutSummary.getAttribute('aria-expanded')).toBe('true')
    expect(bioSummary.getAttribute('aria-expanded')).toBe('false')
  })
})

function CurrentLocation() {
  const location = useLocation()
  return <output data-testid="current-location">{location.pathname}</output>
}
