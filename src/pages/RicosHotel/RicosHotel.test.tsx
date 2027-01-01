import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import RicosHotel from './RicosHotel'

afterEach(cleanup)

function renderHotel(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/ricos-hotel/*" element={<RicosHotel />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe("Rico's Hotel public shell", () => {
  it('renders the demo notice and Philippine home page', () => {
    renderHotel('/ricos-hotel')

    expect(screen.getByRole('note').textContent).toBe('Demo: no real bookings or payments')
    expect(screen.getByRole('heading', { name: 'Close to the bay. Made for the unhurried.' })).toBeTruthy()
  })

  it('shows all seeded room types and opens a room detail', async () => {
    const user = userEvent.setup()
    renderHotel('/ricos-hotel/rooms')

    expect(screen.getByRole('heading', { name: 'Deluxe Room' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Family Room' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Suite' })).toBeTruthy()
    const rooms = screen.getByRole('region', { name: 'Room types' })
    expect(within(rooms).getByRole('img', { name: 'AI-generated concept of a guest room with a bed and coastal view' }).getAttribute('src')).toBe('/ricos-hotel/room-single-concept.jpeg')
    expect(within(rooms).getByRole('img', { name: 'AI-generated concept of a guest room with two beds' }).getAttribute('src')).toBe('/ricos-hotel/room-twin-concept.jpeg')
    expect(within(rooms).getByRole('img', { name: 'AI-generated concept of a guest room with a large bed and sea view' }).getAttribute('src')).toBe('/ricos-hotel/room-deluxe-double-concept.jpeg')

    await user.click(screen.getByRole('link', { name: 'View Deluxe Room' }))
    expect(screen.getByRole('heading', { name: 'Deluxe Room', level: 1 })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'AI-generated concept of a guest room with a bed and coastal view' }).getAttribute('src')).toBe('/ricos-hotel/room-single-concept.jpeg')
  })

  it('shows generated hotel concepts and original illustrations in the gallery', () => {
    renderHotel('/ricos-hotel/gallery')
    const gallery = screen.getByRole('region', { name: 'Hotel gallery' })
    for (const alt of [
      'AI-generated concept of the hotel courtyard pool',
      'AI-generated concept of the hotel lobby with a chandelier',
      'AI-generated concept of the hotel entrance beside the coast',
      'AI-generated concept of the hotel and pool at sunset',
      'AI-generated concept of a guest room with a bed and coastal view',
      'AI-generated concept of a guest room with two beds',
      'AI-generated concept of a guest room with a large bed and sea view',
    ]) {
      expect(within(gallery).getByRole('img', { name: alt })).toBeTruthy()
    }
    expect(screen.getAllByText('AI-generated concept')).toHaveLength(7)
  })

  it('shows a fallback for unknown hotel routes', () => {
    renderHotel('/ricos-hotel/missing-page')
    expect(screen.getByRole('heading', { name: 'We could not find that page' })).toBeTruthy()
  })

  it.each([
    ['Rooms', 'Rooms with coastal calm'],
    ['Dining', 'Flavours with a sense of place'],
    ['Meetings', 'Events with Filipino warmth'],
    ['Gallery', 'A closer look at the hotel'],
    ['Offers', 'Thoughtful extras'],
    ['About', 'Hospitality with warmth and restraint'],
    ['Location', 'Connected to the coast'],
    ['Contact', 'Start a conversation'],
    ['FAQs', 'Frequently asked questions'],
  ])('opens %s from the hotel navigation', async (link, heading) => {
    const user = userEvent.setup()
    renderHotel('/ricos-hotel')

    await user.click(within(screen.getByRole('navigation', { name: 'Hotel navigation' })).getByRole('link', { name: link }))
    expect(screen.getByRole('heading', { name: heading, level: 1 })).toBeTruthy()
  })

  it.each([
    ['/ricos-hotel/restaurant', 'Flavours with a sense of place'],
    ['/ricos-hotel/gallery', 'A closer look at the hotel'],
    ['/ricos-hotel/policies', 'Policies'],
    ['/ricos-hotel/rooms/deluxe-room', 'Deluxe Room'],
    ['/ricos-hotel/admin', 'Rico’s Hotel Portal'],
  ])('opens %s directly within the parent route', (path, heading) => {
    renderHotel(path)
    expect(screen.getByRole('heading', { name: heading, level: 1 })).toBeTruthy()
  })

  it('submits a contact form with simulated success', async () => {
    const user = userEvent.setup()
    renderHotel('/ricos-hotel/contact')

    await user.type(screen.getByLabelText('Name'), 'Demo Guest')
    await user.type(screen.getByLabelText('Email'), 'demo@example.com')
    await user.type(screen.getByLabelText('Message'), 'Please send fictional information.')
    await user.click(screen.getByRole('button', { name: 'Send demo enquiry' }))

    expect(screen.getByRole('status').textContent).toContain('Demo enquiry received.')
    expect(screen.getByRole('status').textContent).toContain('No real message was sent.')
  })

  it('searches rooms and shows an itemised quote', async () => {
    const user = userEvent.setup()
    renderHotel('/ricos-hotel/rooms')

    await user.click(screen.getByRole('button', { name: 'Search availability' }))
    expect(await screen.findByRole('region', { name: 'Available room types' })).toBeTruthy()
    expect(screen.getAllByLabelText('Price breakdown').length).toBeGreaterThan(0)
  })

  it('opens checkout and confirms a mock booking', async () => {
    const user = userEvent.setup()
    renderHotel('/ricos-hotel/book/deluxe-room')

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
    renderHotel('/ricos-hotel/admin')

    expect(screen.getByRole('heading', { name: 'Rico’s Hotel Portal' })).toBeTruthy()
    await user.selectOptions(screen.getByLabelText('Demo role'), 'viewer')
    expect(screen.getByRole('button', { name: 'Inventory and rates' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Content' })).toBeNull()
  })
})
