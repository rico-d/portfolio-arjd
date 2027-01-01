import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import Omorson from './Omorson'

afterEach(cleanup)

describe('Omorson portfolio sample', () => {
  it('renders the page and supports lifecycle tab arrow navigation', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/omorson']}>
        <Omorson />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Industrial facilities, from first study to handover' })).toBeTruthy()
    const study = screen.getByRole('tab', { name: /Study/ })
    await user.click(study)
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: /Planning/ }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel').textContent).toContain('Scope definition')
  })

  it('renders the original industrial works illustration', () => {
    render(
      <MemoryRouter initialEntries={['/omorson']}>
        <Omorson />
      </MemoryRouter>,
    )

    expect(screen.getByRole('img', { name: 'Illustration of pipe racks, vessels and a construction crane' })).toBeTruthy()
  })

  it('renders supplied industrial works images across the page', () => {
    render(
      <MemoryRouter initialEntries={['/omorson']}>
        <Omorson />
      </MemoryRouter>,
    )

    expect(screen.getByRole('img', { name: 'Large industrial pipeline installation across an open construction site' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Bundles of blue industrial pipe prepared for installation' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Technical piping drawing beside a three-dimensional installation view' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Worker finishing a wall inside an industrial construction site' })).toBeTruthy()
  })

  it('links to a historical sample materials catalogue', () => {
    render(
      <MemoryRouter initialEntries={['/omorson']}>
        <Omorson />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Materials' }).getAttribute('href')).toBe('#materials')
    const section = screen.getByRole('region', { name: 'Materials for industrial work' })
    expect(within(section).getByText(/2014–2015 materials list/)).toBeTruthy()
    expect(within(section).getByText('Gypsum putty')).toBeTruthy()
    expect(within(section).getByText('Unit: pail')).toBeTruthy()
  })

  it('filters materials by category and search, including no matches', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/omorson']}>
        <Omorson />
      </MemoryRouter>,
    )

    const section = screen.getByRole('region', { name: 'Materials for industrial work' })
    await user.selectOptions(within(section).getByLabelText('Material category'), 'Valves')
    await user.type(within(section).getByLabelText('Search materials'), 'BALANCING')
    expect(within(section).getByText('Balancing valve, 1 in (25 mm)')).toBeTruthy()
    expect(within(section).getByRole('status').textContent).toBe('1 material shown')
    expect(within(section).queryByText('Gypsum putty')).toBeNull()

    await user.selectOptions(within(section).getByLabelText('Material category'), 'Pipe fittings')
    expect(within(section).getByText('No sample materials match your search and category.')).toBeTruthy()
    expect(within(section).getByRole('status').textContent).toBe('0 materials shown')
  })

  it('filters fictional projects by sector and status', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/omorson']}>
        <Omorson />
      </MemoryRouter>,
    )

    await user.selectOptions(screen.getByLabelText('Sector'), 'Renewables')
    expect(screen.getByRole('rowheader', { name: 'Sundial Solar Campus' })).toBeTruthy()
    expect(screen.queryByRole('rowheader', { name: 'Northwind Reserve' })).toBeNull()

    await user.selectOptions(screen.getByLabelText('Status'), 'Commissioning')
    const projectsSection = screen.getByRole('region', { name: 'Selected project concepts' })
    expect(within(projectsSection).getByRole('status').textContent).toBe('No fictional projects match these filters.')
  })

  it('opens and closes an accessible project detail dialog', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/omorson']}>
        <Omorson />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('rowheader', { name: 'Northwind Reserve' }))
    const dialog = screen.getByRole('dialog', { name: 'Northwind Reserve' })
    expect(within(dialog).getByText('Interconnection study')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Close project details' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
