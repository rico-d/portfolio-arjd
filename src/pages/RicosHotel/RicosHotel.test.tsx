import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import RicosHotel from './RicosHotel'

afterEach(cleanup)

describe("Rico's Hotel public shell", () => {
  it('renders the demo notice and Philippine home page', () => {
    render(
      <MemoryRouter initialEntries={['/ricos-hotel']}>
        <RicosHotel />
      </MemoryRouter>,
    )

    expect(screen.getByRole('note').textContent).toBe('Demo: no real bookings or payments')
    expect(screen.getByRole('heading', { name: 'Close to the bay. Made for the unhurried.' })).toBeTruthy()
  })

  it('shows all seeded room types and opens a room detail', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/ricos-hotel/rooms']}>
        <RicosHotel />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Deluxe Room' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Family Room' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Suite' })).toBeTruthy()

    await user.click(screen.getByRole('link', { name: 'View Deluxe Room' }))
    expect(screen.getByRole('heading', { name: 'Deluxe Room', level: 1 })).toBeTruthy()
  })

  it('shows the original gallery images and fallback for unknown routes', () => {
    render(
      <MemoryRouter initialEntries={['/ricos-hotel/gallery']}>
        <RicosHotel />
      </MemoryRouter>,
    )
    expect(screen.getByRole('img', { name: 'Outdoor pool with palms and hills' })).toBeTruthy()

    cleanup()
    render(
      <MemoryRouter initialEntries={['/ricos-hotel/missing-page']}>
        <RicosHotel />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'We could not find that page' })).toBeTruthy()
  })

  it('submits a contact form with simulated success', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/ricos-hotel/contact']}>
        <RicosHotel />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Name'), 'Demo Guest')
    await user.type(screen.getByLabelText('Email'), 'demo@example.com')
    await user.type(screen.getByLabelText('Message'), 'Please send fictional information.')
    await user.click(screen.getByRole('button', { name: 'Send demo enquiry' }))

    expect(screen.getByRole('status').textContent).toContain('Demo enquiry received.')
    expect(screen.getByRole('status').textContent).toContain('No real message was sent.')
  })

  it('searches rooms and shows an itemised quote', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/ricos-hotel/rooms']}>
        <RicosHotel />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Search availability' }))
    expect(await screen.findByRole('region', { name: 'Available room types' })).toBeTruthy()
    expect(screen.getAllByLabelText('Price breakdown').length).toBeGreaterThan(0)
  })

  it('opens checkout and confirms a mock booking', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/ricos-hotel/book/deluxe-room']}>
        <RicosHotel />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Name'), 'Demo Guest')
    await user.type(screen.getByLabelText('Email'), 'demo@example.com')
    await user.type(screen.getByLabelText('Phone'), '+63 900 000 0000')
    await user.click(screen.getByRole('button', { name: 'Create 15-minute hold' }))
    expect(await screen.findByRole('region', { name: 'Mock payment' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Run mock payment' }))
    expect(await screen.findByText('Booking confirmed')).toBeTruthy()
  })

  it('renders the role-switchable demo admin portal', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/ricos-hotel/admin']}>
        <RicosHotel />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Rico’s Hotel Portal' })).toBeTruthy()
    await user.selectOptions(screen.getByLabelText('Demo role'), 'viewer')
    expect(screen.getByRole('button', { name: 'Inventory and rates' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Content' })).toBeNull()
  })
})
