import { cleanup, fireEvent, render, screen, waitForElementToBeRemoved, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import HousingAdmin from './HousingAdmin'

afterEach(cleanup)

describe('Housing marketplace and admin flow', () => {
  it('lets a visitor browse and request a service without signing in', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <HousingAdmin />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Find a local service' })).toBeTruthy()
    expect(screen.getByText(/without an account or subscription/i)).toBeTruthy()
    expect(await screen.findAllByText('Offered by Alex Hart')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: /Request Seasonal lawn care/i }))
    await user.type(screen.getByRole('textbox', { name: 'Your name' }), 'Chris Homeowner')
    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'chris@example.test')
    await user.type(screen.getByRole('textbox', { name: 'Service address or area' }), 'West District')
    await user.type(screen.getByRole('textbox', { name: 'What do you need?' }), 'Please mow the front lawn this week.')
    await user.click(screen.getByRole('button', { name: 'Send service request' }))
    expect(await screen.findByText(/request for Seasonal lawn care was submitted/i)).toBeTruthy()
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
  })

  it('opens the separate admin dashboard after login and moderates user accounts', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <HousingAdmin />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Admin sign in' }))
    expect(screen.getByText(/does not authenticate or protect real accounts/i)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Sign in as demo admin' }))
    expect(await screen.findByRole('heading', { name: 'Marketplace overview' })).toBeTruthy()

    await user.click(screen.getByRole('tab', { name: 'Users' }))
    const accountElement = screen.getByText('Avery Brooks').closest('.housing-record-card')
    if (!(accountElement instanceof HTMLElement)) throw new Error('Expected the homeowner account card to be rendered.')
    const account = accountElement
    await user.click(within(account).getByRole('button', { name: 'Suspend' }))

    const dialog = screen.getByRole('dialog', { name: 'Suspend account' })
    const confirm = within(dialog).getByRole('button', { name: 'Suspend' })
    expect((confirm as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Reason' }), {
      target: { value: 'Repeated spam reports' },
    })
    await user.click(confirm)

    expect(await within(account).findByText('suspended')).toBeTruthy()
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    await user.click(screen.getByRole('tab', { name: 'Audit Log' }))
    expect(await screen.findByText('Suspended account')).toBeTruthy()
    expect(screen.getAllByText('Reason: Repeated spam reports')).toHaveLength(2)
  })

  it('creates an invitation and accepts it once in the current demo session', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/housing-admin']}>
        <HousingAdmin />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Admin sign in' }))
    await user.click(screen.getByRole('button', { name: 'Sign in as demo admin' }))
    await screen.findByRole('heading', { name: 'Marketplace overview' })
    await user.click(screen.getByRole('tab', { name: 'Invites' }))
    await user.type(screen.getByRole('textbox', { name: 'Provider email' }), 'new-invitee@example.test')
    await user.click(screen.getByRole('button', { name: 'Create invite' }))
    expect(await screen.findByText('Invitation created for new-invitee@example.test')).toBeTruthy()

    const link = screen.getByRole('textbox', { name: 'Demo invite link' }) as HTMLInputElement
    const url = new URL(link.value)
    const token = url.searchParams.get('invite')
    expect(token).toBeTruthy()
    expect(screen.getByText(/works only in this demo session/i)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Open invite in this demo' }))
    expect(await screen.findByRole('heading', { name: 'Provider invitation' })).toBeTruthy()
    await user.type(screen.getByRole('textbox', { name: 'Your name' }), 'New Invitee')
    await user.click(screen.getByRole('button', { name: 'Accept invitation' }))
    expect(await screen.findByRole('heading', { name: 'Invitation accepted' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Return to Housing Admin' }))
    await user.click(screen.getByRole('tab', { name: 'Users' }))
    expect(await screen.findByText('New Invitee')).toBeTruthy()
  })
})
