import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Omorson from './Omorson'
import { MATERIALS_KEY, readMaterials } from '../../components/Omorson/materialRepository'
import TimeCalendar from '../../components/Omorson/workforce/TimeCalendar'
import { deleteEmployee, readWorkforce, recordTime, saveEmployee, WORKFORCE_KEY } from '../../components/Omorson/workforce/repository'
import { writeSession } from '../../components/Omorson/workforce/session'
import { manilaDay } from '../../components/Omorson/workforce/time'
import { ensureProjects, saveProject } from '../../components/Omorson/workforce/projectRepository'

function renderOmorson(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/omorson/*" element={<Omorson />} /></Routes></MemoryRouter>)
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Omorson demo access', () => {
  it('lets a visitor choose a role, validate an employee number, and switch to admin login', async () => {
    const user = userEvent.setup()
    renderOmorson('/omorson')
    await user.click(screen.getByRole('button', { name: 'Login' }))
    const dialog = screen.getByRole('dialog', { name: 'Log in' })
    await user.click(within(dialog).getByRole('button', { name: 'Employee' }))
    expect(document.activeElement).toBe(within(dialog).getByLabelText('Employee number (1–50)'))
    await user.click(within(dialog).getByRole('button', { name: 'Log in' }))
    expect(within(dialog).getByRole('alert').textContent).toContain('1 to 50')
    await user.click(within(dialog).getByRole('button', { name: /Choose another role/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Admin' }))
    expect(screen.getByRole('heading', { name: 'Employee roster' })).toBeTruthy()
    expect(screen.queryByLabelText('Username')).toBeNull()
    expect(screen.queryByLabelText('Password')).toBeNull()
  })

  it('closes the role selection with Escape and restores focus', async () => {
    const user = userEvent.setup()
    renderOmorson('/omorson')
    const button = screen.getByRole('button', { name: 'Login' })
    await user.click(button)
    expect(screen.getByRole('dialog', { name: 'Log in' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it.each([
    ['/omorson/employee', 'Employee time clock'],
    ['/omorson/admin', 'Admin sign in'],
  ])('redirects an unauthenticated direct visit to %s', (path, heading) => {
    renderOmorson(path)
    expect(screen.getByRole('heading', { name: heading })).toBeTruthy()
    expect(screen.getByText(/Demo only/)).toBeTruthy()
  })

  it('does not let an employee session access the admin route', () => {
    writeSession({ role: 'employee', employeeNumber: 1 })
    renderOmorson('/omorson/admin')
    expect(screen.getByRole('heading', { name: 'Admin sign in' })).toBeTruthy()
  })

  it('does not let an admin session access the employee route', () => {
    writeSession({ role: 'admin' })
    renderOmorson('/omorson/employee')
    expect(screen.getByRole('heading', { name: 'Employee time clock' })).toBeTruthy()
  })

  it('validates missing, out-of-range, unknown and inactive employee numbers', async () => {
    const user = userEvent.setup()
    deleteEmployee(2)
    const employee = readWorkforce().employees.find((item) => item.number === 3)!
    saveEmployee({ ...employee, active: false }, 3)
    renderOmorson('/omorson/login/employee')
    const field = screen.getByLabelText('Employee number (1–50)')
    const submit = screen.getByRole('button', { name: 'Log in' })
    await user.click(submit)
    expect(screen.getByRole('alert').textContent).toContain('1 to 50')
    await user.type(field, '51')
    await user.click(submit)
    expect(screen.getByRole('alert').textContent).toContain('1 to 50')
    await user.clear(field)
    await user.type(field, '2')
    await user.click(submit)
    expect(screen.getByRole('alert').textContent).toContain('not found')
    await user.clear(field)
    await user.type(field, '3')
    await user.click(submit)
    expect(screen.getByRole('alert').textContent).toContain('inactive')
  })

  it('persists time in and out and allows a direct revisit with the session', async () => {
    const user = userEvent.setup()
    renderOmorson('/omorson/login/employee')
    await user.type(screen.getByLabelText('Employee number (1–50)'), '1')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(screen.getByRole('heading', { name: 'Ari Avena' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Time Out' }).hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Time In' }))
    expect(screen.getByRole('status').textContent).toContain('Time in recorded')
    expect(screen.getByRole('button', { name: 'Time In' }).hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Time Out' }))
    expect(screen.getByRole('status').textContent).toContain('Time out recorded')
    expect(readWorkforce().entries.find((entry) => entry.employeeNumber === 1 && !entry.source)?.timeOut).toBeTruthy()
    cleanup()
    renderOmorson('/omorson/employee')
    expect(screen.getByRole('heading', { name: 'Ari Avena' })).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Today’s records' })).getByText(/Time Out:/)).toBeTruthy()
    const history = screen.getByRole('region', { name: 'Time records calendar' })
    const todayCell = history.querySelector<HTMLElement>('[data-today="true"]')!
    expect(within(todayCell).getByText(/In: .* (AM|PM)/)).toBeTruthy()
    expect(within(todayCell).getByText(/Out: .* (AM|PM)/)).toBeTruthy()
  })

  it('shows a session storage failure rather than logging in', async () => {
    const user = userEvent.setup()
    renderOmorson('/omorson/login/admin')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    await user.click(screen.getByRole('button', { name: 'Enter admin demo' }))
    expect(screen.getByRole('alert').textContent).toContain('Cannot save the demo session')
  })
})

describe('Omorson roster', () => {
  it('lets admins create and assign projects and shows employee-specific offsite dates', async () => {
    const user = userEvent.setup()
    const today = manilaDay(new Date())
    writeSession({ role: 'admin' })
    renderOmorson('/omorson/admin?view=projects')
    expect(await screen.findByText('Azure Residences Maintenance')).toBeTruthy()
    expect(screen.getByText('10 projects found')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Add project' }))
    let dialog = screen.getByRole('dialog', { name: 'Add project' })
    await user.type(within(dialog).getByLabelText('Project name'), 'Sample office upgrade')
    fireEvent.change(within(dialog).getByLabelText('Start date'), { target: { value: today } })
    fireEvent.change(within(dialog).getByLabelText('End date'), { target: { value: today } })
    await user.selectOptions(within(dialog).getByLabelText('Material'), readMaterials()[0].id)
    await user.clear(within(dialog).getByLabelText('Quantity'))
    await user.type(within(dialog).getByLabelText('Quantity'), '2.5')
    await user.click(within(dialog).getByRole('button', { name: 'Add material' }))
    await user.selectOptions(within(dialog).getByLabelText('Employee'), '3')
    await user.click(within(dialog).getByRole('button', { name: 'Add employee' }))
    fireEvent.change(within(dialog).getByLabelText('Offsite date for #3 Cai Avena'), { target: { value: today } })
    await user.click(within(dialog).getByRole('button', { name: 'Mark offsite date' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save project' }))
    const project = readWorkforce().projects!.find((item) => item.name === 'Sample office upgrade')!
    expect(project.materials[0].quantity).toBe(2.5)
    expect(project.assignments).toEqual([{ employeeNumber: 3, offsiteDates: [today] }])
    expect(screen.getByRole('region', { name: 'Project details: Sample office upgrade' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Edit project and assignments' }))
    dialog = screen.getByRole('dialog', { name: 'Edit project' })
    fireEvent.change(within(dialog).getByLabelText('End date'), { target: { value: '2000-01-01' } })
    await user.click(within(dialog).getByRole('button', { name: 'Save project' }))
    expect(within(dialog).getByRole('alert').textContent).toContain('end date')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    cleanup()
    writeSession({ role: 'employee', employeeNumber: 3 })
    renderOmorson('/omorson/employee')
    const currentProjects = screen.getByRole('region', { name: 'My current projects' })
    const projectRow = within(currentProjects).getByText('Sample office upgrade').closest('li')!
    expect(within(projectRow).getByText('Not needed on site today.')).toBeTruthy()
    saveProject({ ...project, assignments: [{ employeeNumber: 3, offsiteDates: [] }] }, project)
    fireEvent(window, new StorageEvent('storage', { key: WORKFORCE_KEY }))
    expect(within(currentProjects).getByText('Sample office upgrade').closest('li')?.textContent).toContain('No off-site exception marked for today.')
    cleanup()
    writeSession({ role: 'admin' })
    renderOmorson('/omorson/admin?view=projects')
    await user.type(screen.getByLabelText('Search projects'), 'Sample office upgrade')
    await user.click(screen.getByRole('button', { name: 'Manage project Sample office upgrade' }))
    await user.click(screen.getByRole('button', { name: 'Delete project' }))
    const confirmation = screen.getByRole('dialog', { name: 'Delete project?' })
    await user.click(within(confirmation).getByRole('button', { name: 'Delete project' }))
    expect(readWorkforce().projects?.some((item) => item.name === 'Sample office upgrade')).toBe(false)
  })

  it('reflects an admin name edit on employee login', async () => {
    const user = userEvent.setup()
    writeSession({ role: 'admin' })
    renderOmorson('/omorson/admin')
    expect(screen.getByRole('button', { name: 'Add employee' }).hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Edit Ari Avena' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit employee' })
    await user.clear(within(dialog).getByLabelText('First name'))
    await user.type(within(dialog).getByLabelText('First name'), 'Nova')
    await user.click(within(dialog).getByRole('button', { name: 'Save employee' }))
    expect(screen.getByRole('status').textContent).toBe('Employee updated.')
    await user.click(screen.getByRole('button', { name: 'Log out' }))
    await user.click(screen.getByRole('button', { name: 'Login' }))
    const login = screen.getByRole('dialog', { name: 'Log in' })
    await user.click(within(login).getByRole('button', { name: 'Employee' }))
    await user.type(within(login).getByLabelText('Employee number (1–50)'), '1')
    await user.click(within(login).getByRole('button', { name: 'Log in' }))
    expect(screen.getByRole('heading', { name: 'Nova Avena' })).toBeTruthy()
  })

  describe('Omorson materials administration', () => {
    it('explains why a project-assigned material cannot be deleted', async () => {
      const user = userEvent.setup()
      ensureProjects()
      writeSession({ role: 'admin' })
      renderOmorson('/omorson/admin?view=materials')
      const material = readMaterials()[0]
      await user.click(screen.getByRole('button', { name: `Delete material ${material.description}` }))
      const dialog = screen.getByRole('dialog', { name: 'Delete material?' })
      await user.click(within(dialog).getByRole('button', { name: 'Delete material' }))
      expect(within(dialog).getByRole('alert').textContent).toContain('assigned to a project')
      expect(readMaterials().some((item) => item.id === material.id)).toBe(true)
    })

    it('adds and edits materials that appear in the public catalogue', async () => {
      const user = userEvent.setup()
      writeSession({ role: 'admin' })
      renderOmorson('/omorson/admin')
      await user.click(screen.getByRole('link', { name: 'Materials' }))
      const materials = screen.getByRole('region', { name: 'Materials catalogue' })
      expect(within(materials).getByRole('img', { name: /Illustration of Ball valve, ½ in/ })).toBeTruthy()
      await user.click(within(materials).getByRole('button', { name: 'Add material' }))
      let dialog = screen.getByRole('dialog', { name: 'Add material' })
      await user.click(within(dialog).getByRole('button', { name: 'Save material' }))
      expect(within(dialog).getByRole('alert').textContent).toContain('description')
      await user.type(within(dialog).getByLabelText('Description'), 'Demo pipe')
      await user.selectOptions(within(dialog).getByLabelText('Category'), 'Pipe fittings')
      await user.type(within(dialog).getByLabelText('Unit'), 'length')
      await user.click(within(dialog).getByRole('button', { name: 'Save material' }))
      expect(within(materials).getByText('Demo pipe')).toBeTruthy()
      expect(within(materials).getByRole('img', { name: 'Illustration unavailable for Demo pipe' })).toBeTruthy()
      await user.click(within(materials).getByRole('button', { name: 'Edit material Demo pipe' }))
      dialog = screen.getByRole('dialog', { name: 'Edit material' })
      await user.clear(within(dialog).getByLabelText('Description'))
      await user.type(within(dialog).getByLabelText('Description'), 'Updated demo pipe')
      await user.click(within(dialog).getByRole('button', { name: 'Save material' }))
      await user.click(screen.getByRole('button', { name: 'Log out' }))
      const publicMaterials = screen.getByRole('region', { name: 'Materials for industrial work' })
      expect(within(publicMaterials).getByText('Updated demo pipe')).toBeTruthy()
      expect(within(publicMaterials).getByText('Unit: length')).toBeTruthy()
      expect(within(publicMaterials).queryByText('Demo pipe')).toBeNull()
    })

    it('confirms deletions before removing a material from the public catalogue', async () => {
      const user = userEvent.setup()
      writeSession({ role: 'admin' })
      renderOmorson('/omorson/admin')
      await user.click(screen.getByRole('link', { name: 'Materials' }))
      const materials = screen.getByRole('region', { name: 'Materials catalogue' })
      await user.type(within(materials).getByLabelText('Search catalogue'), 'Gypsum putty')
      await user.click(within(materials).getByRole('button', { name: 'Delete material Gypsum putty' }))
      let dialog = screen.getByRole('dialog', { name: 'Delete material?' })
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      expect(within(materials).getByText('Gypsum putty')).toBeTruthy()
      await user.click(within(materials).getByRole('button', { name: 'Delete material Gypsum putty' }))
      dialog = screen.getByRole('dialog', { name: 'Delete material?' })
      await user.click(within(dialog).getByRole('button', { name: 'Delete material' }))
      await user.click(screen.getByRole('button', { name: 'Log out' }))
      const publicMaterials = screen.getByRole('region', { name: 'Materials for industrial work' })
      expect(within(publicMaterials).queryByText('Gypsum putty')).toBeNull()
    })

    it('returns to the previous page when the last material on a page is deleted', async () => {
      const user = userEvent.setup()
      const materials = readMaterials().slice(0, 6)
      localStorage.setItem(MATERIALS_KEY, JSON.stringify(materials))
      writeSession({ role: 'admin' })
      renderOmorson('/omorson/admin?view=materials')
      await user.click(within(screen.getByRole('navigation', { name: 'Materials pagination' })).getByRole('button', { name: 'Next' }))
      const catalogue = screen.getByRole('region', { name: 'Materials catalogue' })
      expect(within(catalogue).getByText('Page 2 of 2')).toBeTruthy()
      await user.click(within(catalogue).getByRole('button', { name: `Delete material ${materials[5].description}` }))
      await user.click(within(screen.getByRole('dialog', { name: 'Delete material?' })).getByRole('button', { name: 'Delete material' }))
      expect(within(catalogue).getByText('Page 1 of 1')).toBeTruthy()
      expect(within(catalogue).getAllByRole('listitem')).toHaveLength(5)
    })
  })

  it('confirms deletion, clears associated time entries, and resets demo data', async () => {
    const user = userEvent.setup()
    recordTime(1, 'in')
    writeSession({ role: 'admin' })
    renderOmorson('/omorson/admin')
    await user.click(screen.getByRole('button', { name: 'Delete Ari Avena' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete employee?' })
    expect(within(dialog).getByText(/all their time entries/)).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Delete employee' }))
    expect(readWorkforce().entries.some((entry) => entry.employeeNumber === 1)).toBe(false)
    expect(screen.getByRole('button', { name: 'Add employee' }).hasAttribute('disabled')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Reset demo data' }))
    const reset = screen.getByRole('dialog', { name: 'Reset demo data?' })
    await user.click(within(reset).getByRole('button', { name: 'Reset demo data' }))
    expect(readWorkforce().employees).toHaveLength(50)
    expect(readWorkforce().entries.every((entry) => entry.source === 'sample')).toBe(true)
  })

  it('shows sample and recorded time entries for employees in the admin view', async () => {
    const user = userEvent.setup()
    recordTime(1, 'in')
    recordTime(1, 'out')
    writeSession({ role: 'admin' })
    renderOmorson('/omorson/admin')
    await user.click(screen.getByRole('link', { name: 'Time records' }))
    const area = screen.getByRole('region', { name: 'Employee time records' })
    const first = within(area).getByRole('button', { name: /#1 Ari Avena/ })
    const second = within(area).getByRole('button', { name: /#2 Bea Avena/ })
    await user.click(first)
    expect(within(area).getByRole('region', { name: 'Time records calendar' })).toBeTruthy()
    expect(within(area).getAllByText('Demo sample').length).toBeGreaterThan(0)
    expect(within(area).getAllByText(/In: .* (AM|PM)/).length).toBeGreaterThan(0)
    expect(within(area).getAllByText(/Out: .* (AM|PM)/).length).toBeGreaterThan(0)
    await user.click(second)
    expect(first.getAttribute('aria-expanded')).toBe('false')
    expect(second.getAttribute('aria-expanded')).toBe('true')
    expect(within(area).getAllByRole('region', { name: 'Time records calendar' })).toHaveLength(1)
    expect(within(area).getByRole('heading', { name: '#2 Bea Avena' })).toBeTruthy()
  })

  it('places all four weeks of Manila dates and multiple shifts in the calendar', async () => {
    const user = userEvent.setup()
    const employee = readWorkforce().employees[0]
    render(<TimeCalendar employee={employee} asOf="2027-01-01" entries={[
      { id: 'early', employeeNumber: employee.number, timeIn: '2026-12-30T00:00:00Z', timeOut: '2026-12-30T09:00:00Z', source: 'sample' },
      { id: 'overnight', employeeNumber: employee.number, timeIn: '2026-12-30T15:00:00Z', timeOut: '2026-12-30T17:00:00Z' },
      { id: 'open', employeeNumber: employee.number, timeIn: '2026-12-31T23:00:00Z' },
      { id: 'older', employeeNumber: employee.number, timeIn: '2026-12-01T01:00:00Z' },
      { id: 'other-employee', employeeNumber: 2, timeIn: '2026-12-30T01:00:00Z' },
    ]} />)
    const calendar = screen.getByRole('region', { name: 'Time records calendar' })
    expect(within(calendar).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
    ])
    expect(calendar.querySelectorAll('time')).toHaveLength(28)
    expect(calendar.querySelector('time[datetime="2026-12-05"]')?.closest('td')?.cellIndex).toBe(6)
    expect(calendar.querySelector('time[datetime="2026-12-06"]')?.closest('td')?.cellIndex).toBe(0)
    const date = calendar.querySelector('time[datetime="2026-12-30"]')?.closest('td')
    expect(date).toBeTruthy()
    expect(date?.cellIndex).toBe(3)
    expect(within(date!).getByText('In: 08:00:00 AM')).toBeTruthy()
    expect(within(date!).getByText('In: 11:00:00 PM')).toBeTruthy()
    expect(within(date!).getByText(/Out: 01:00:00 AM .*December 31, 2026/)).toBeTruthy()
    expect(within(calendar).getByText('Out: Open shift')).toBeTruthy()
    await user.click(screen.getByText('Other dates (1)'))
    expect(screen.getByText(/December 1, 2026/)).toBeTruthy()
  })

  it('uses four complete calendar rows when the period begins on Sunday', () => {
    const employee = readWorkforce().employees[0]
    render(<TimeCalendar employee={employee} asOf="2027-01-02" entries={[]} />)
    const calendar = screen.getByRole('region', { name: 'Time records calendar' })
    expect(calendar.querySelectorAll('tbody tr')).toHaveLength(4)
    expect(calendar.querySelector('time[datetime="2026-12-06"]')?.closest('td')?.cellIndex).toBe(0)
    expect(calendar.querySelector('time[datetime="2027-01-02"]')?.closest('td')?.cellIndex).toBe(6)
  })

  it('navigates employee projects and time records by month within the scheduling range', async () => {
    const user = userEvent.setup()
    const employee = readWorkforce().employees[0]
    render(<TimeCalendar employee={employee} asOf="2027-01-31" mode="employee" entries={[
      { id: 'record', employeeNumber: employee.number, timeIn: '2027-01-30T01:00:00Z', timeOut: '2027-01-30T09:00:00Z' },
      { id: 'someone-else', employeeNumber: 2, timeIn: '2027-01-30T02:00:00Z' },
    ]} projects={[
      { id: 'a', name: 'Assigned site', startDate: '2027-02-01', endDate: '2027-02-03', materials: [], assignments: [{ employeeNumber: employee.number, offsiteDates: ['2027-02-02'] }] },
      { id: 'b', name: 'Other site', startDate: '2027-02-01', endDate: '2027-02-03', materials: [], assignments: [{ employeeNumber: 2, offsiteDates: [] }] },
    ]} />)
    const calendar = screen.getByRole('region', { name: 'Time records calendar' })
    const previous = screen.getByRole('button', { name: 'Previous month' })
    const next = screen.getByRole('button', { name: 'Next month' })
    expect(screen.getByRole('heading', { name: 'January 2027' })).toBeTruthy()
    expect(previous.hasAttribute('disabled')).toBe(true)
    expect(calendar.querySelector('time[datetime="2027-01-04"]')).toBeTruthy()
    const cell = (date: string) => calendar.querySelector(`time[datetime="${date}"]`)!.closest('td')!
    expect(cell('2027-01-03').className).toContain('is-outside-range')
    expect(within(cell('2027-01-30')).getByText('In: 09:00:00 AM')).toBeTruthy()
    await user.click(next)
    expect(screen.getByRole('heading', { name: 'February 2027' })).toBeTruthy()
    expect(calendar.querySelector('time[datetime="2027-01-30"]')).toBeNull()
    expect(within(cell('2027-02-01')).getByText('Assigned site')).toBeTruthy()
    expect(within(cell('2027-02-02')).getByText('Not needed on site')).toBeTruthy()
    expect(within(cell('2027-02-03')).getByText('Assigned site')).toBeTruthy()
    expect(within(cell('2027-02-04')).queryByText('Assigned site')).toBeNull()
    expect(within(calendar).queryByText('Other site')).toBeNull()
    for (let index = 0; index < 5; index++) await user.click(next)
    expect(screen.getByRole('heading', { name: 'July 2027' })).toBeTruthy()
    expect(calendar.querySelector('time[datetime="2027-07-31"]')).toBeTruthy()
    expect(next.hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(screen.getByRole('heading', { name: 'January 2027' })).toBeTruthy()
  })

  it('navigates across years and marks dates outside the exact range', async () => {
    const user = userEvent.setup()
    const employee = readWorkforce().employees[0]
    render(<TimeCalendar employee={employee} asOf="2027-01-01" mode="employee" entries={[
      { id: 'outside', employeeNumber: employee.number, timeIn: '2027-07-02T01:00:00Z' },
    ]} projects={[
      { id: 'a', name: 'Long project', startDate: '2026-01-01', endDate: '2028-01-01', materials: [], assignments: [{ employeeNumber: employee.number, offsiteDates: [] }] },
    ]} />)
    const calendar = screen.getByRole('region', { name: 'Time records calendar' })
    const previous = screen.getByRole('button', { name: 'Previous month' })
    const next = screen.getByRole('button', { name: 'Next month' })
    const cell = (date: string) => calendar.querySelector(`time[datetime="${date}"]`)!.closest('td')!
    await user.click(previous)
    expect(screen.getByRole('heading', { name: 'December 2026' })).toBeTruthy()
    expect(previous.hasAttribute('disabled')).toBe(true)
    expect(cell('2026-12-04').className).toContain('is-outside-range')
    expect(within(cell('2026-12-04')).queryByText('Long project')).toBeNull()
    expect(within(cell('2026-12-05')).getByText('Long project')).toBeTruthy()
    for (let index = 0; index < 7; index++) await user.click(next)
    expect(screen.getByRole('heading', { name: 'July 2027' })).toBeTruthy()
    expect(next.hasAttribute('disabled')).toBe(true)
    expect(within(cell('2027-07-01')).getByText('Long project')).toBeTruthy()
    expect(cell('2027-07-02').className).toContain('is-outside-range')
    expect(within(cell('2027-07-02')).queryByText('Long project')).toBeNull()
    expect(within(cell('2027-07-02')).queryByText(/In:/)).toBeNull()
    await user.click(screen.getByText('Other dates (1)'))
    expect(screen.getByText(/July 2, 2027/)).toBeTruthy()
  })

  it('keeps the selected month when records update', async () => {
    const user = userEvent.setup()
    const employee = readWorkforce().employees[0]
    const { rerender } = render(<TimeCalendar employee={employee} asOf="2027-01-31" mode="employee" entries={[]} projects={[]} />)
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    rerender(<TimeCalendar employee={employee} asOf="2027-01-31" mode="employee" entries={[
      { id: 'record', employeeNumber: employee.number, timeIn: '2027-02-02T01:00:00Z' },
    ]} projects={[]} />)
    expect(screen.getByRole('heading', { name: 'February 2027' })).toBeTruthy()
    expect(screen.getByText('In: 09:00:00 AM')).toBeTruthy()
  })

  it('switches admin views and paginates and searches each list', async () => {
    const user = userEvent.setup()
    writeSession({ role: 'admin' })
    renderOmorson('/omorson/admin')
    const table = screen.getByRole('region', { name: 'Employee roster table' })
    expect(within(table).getAllByRole('rowheader')).toHaveLength(5)
    expect(within(table).getByRole('rowheader', { name: 'Ari Avena' })).toBeTruthy()
    await user.click(within(screen.getByRole('navigation', { name: 'Employees pagination' })).getByRole('button', { name: 'Next' }))
    expect(within(table).getAllByRole('rowheader')).toHaveLength(5)
    expect(within(table).queryByRole('rowheader', { name: 'Ari Avena' })).toBeNull()
    await user.type(screen.getByLabelText('Search employees'), 'Ari Avena')
    expect(within(table).getAllByRole('rowheader')).toHaveLength(1)
    expect(screen.getByText('Page 1 of 1')).toBeTruthy()

    await user.click(screen.getByRole('link', { name: 'Time records' }))
    expect(screen.queryByRole('region', { name: 'Employee roster table' })).toBeNull()
    const timeRecords = screen.getByRole('region', { name: 'Employee time records' })
    expect(within(timeRecords).getAllByRole('button', { expanded: false })).toHaveLength(5)
    await user.click(within(screen.getByRole('navigation', { name: 'Time records pagination' })).getByRole('button', { name: 'Next' }))
    expect(within(timeRecords).queryByRole('button', { name: /#1 Ari Avena/ })).toBeNull()
    await user.type(within(timeRecords).getByLabelText('Search time records'), 'Ari Avena')
    expect(within(timeRecords).getByRole('button', { name: /#1 Ari Avena/ })).toBeTruthy()
    expect(within(timeRecords).getAllByRole('button', { expanded: false })).toHaveLength(1)

    await user.click(screen.getByRole('link', { name: 'Materials' }))
    expect(screen.queryByRole('region', { name: 'Employee time records' })).toBeNull()
    const materials = screen.getByRole('region', { name: 'Materials catalogue' })
    expect(within(materials).getAllByRole('listitem')).toHaveLength(5)
    await user.click(within(screen.getByRole('navigation', { name: 'Materials pagination' })).getByRole('button', { name: 'Next' }))
    expect(within(materials).getAllByRole('listitem')).toHaveLength(5)
    await user.type(within(materials).getByLabelText('Search catalogue'), 'Gypsum putty')
    expect(within(materials).getAllByRole('listitem')).toHaveLength(1)
    expect(within(materials).getByText('Page 1 of 1')).toBeTruthy()
  })

  it.each(['/omorson/admin?view=materials', '/omorson/admin#omorson-admin-materials'])('opens materials directly at %s', (path) => {
    writeSession({ role: 'admin' })
    renderOmorson(path)
    expect(screen.getByRole('heading', { name: 'Materials catalogue' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Employee roster' })).toBeNull()
  })
  it('validates new employees and supports filtering and changing status', async () => {
    const user = userEvent.setup()
    deleteEmployee(1)
    writeSession({ role: 'admin' })
    renderOmorson('/omorson/admin')
    await user.click(screen.getByRole('button', { name: 'Add employee' }))
    const dialog = screen.getByRole('dialog', { name: 'Add employee' })
    await user.click(within(dialog).getByRole('button', { name: 'Save employee' }))
    expect(within(dialog).getByRole('alert').textContent).toContain('name')
    await user.type(within(dialog).getByLabelText('First name'), 'Demo')
    await user.type(within(dialog).getByLabelText('Last name'), 'Worker')
    await user.type(within(dialog).getByLabelText('Position'), 'Planner')
    const number = within(dialog).getByLabelText('Employee number (1–50)')
    await user.clear(number)
    await user.type(number, '2')
    await user.click(within(dialog).getByRole('button', { name: 'Save employee' }))
    expect(within(dialog).getByRole('alert').textContent).toContain('already in use')
    await user.clear(number)
    await user.type(number, '1')
    await user.click(within(dialog).getByRole('button', { name: 'Save employee' }))
    await user.click(screen.getByRole('button', { name: 'Deactivate Demo Worker' }))
    await user.selectOptions(screen.getByLabelText('Status'), 'Inactive')
    expect(screen.getByRole('rowheader', { name: 'Demo Worker' })).toBeTruthy()
    expect(screen.queryByRole('rowheader', { name: 'Bea Avena' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Reactivate Demo Worker' }))
    expect(screen.queryByRole('rowheader', { name: 'Demo Worker' })).toBeNull()
    expect(readWorkforce().employees.find((employee) => employee.number === 1)?.active).toBe(true)
  })
})
