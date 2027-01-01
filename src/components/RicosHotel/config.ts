import type { HotelConfig } from './types'

export const HOTEL_CONFIG: HotelConfig = {
  name: "Rico's Hotel",
  locale: 'en-PH',
  currency: 'PHP',
  timezone: 'Asia/Manila',
  phoneFormat: '+63',
  vatRate: 0.12,
  serviceCharge: 0.1,
  demoNotice: 'Demo: no real bookings or payments',
  images: {
    hero: {
      src: '/ricos-hotel/hero-bay.svg',
      alt: 'Sunset over a bay with a bangka and coconut palms',
      width: 1600,
      height: 1000,
    },
    facade: {
      src: '/ricos-hotel/facade.svg',
      alt: 'Hotel facade inspired by the bahay na bato',
      width: 1600,
      height: 1000,
    },
    deluxe: {
      src: '/ricos-hotel/room-deluxe.svg',
      alt: 'Deluxe room with a capiz window',
      width: 1600,
      height: 1000,
    },
    family: {
      src: '/ricos-hotel/room-family.svg',
      alt: 'Family room with two beds',
      width: 1600,
      height: 1000,
    },
    suite: {
      src: '/ricos-hotel/room-suite.svg',
      alt: 'Suite with a view of the sea',
      width: 1600,
      height: 1000,
    },
    dining: {
      src: '/ricos-hotel/dining.svg',
      alt: 'Filipino dishes on banana leaf',
      width: 1600,
      height: 1000,
    },
    events: {
      src: '/ricos-hotel/events.svg',
      alt: 'Function hall with parol lanterns',
      width: 1600,
      height: 1000,
    },
    pool: {
      src: '/ricos-hotel/pool.svg',
      alt: 'Outdoor pool with palms and hills',
      width: 1600,
      height: 1000,
    },
  },
}
