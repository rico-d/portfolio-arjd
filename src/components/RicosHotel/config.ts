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
      src: '/ricos-hotel/resort-pool.jpeg',
      alt: 'AI-generated concept of the hotel and pool at sunset',
      width: 756,
      height: 1344,
    },
    facade: {
      src: '/ricos-hotel/hotel-exterior.jpeg',
      alt: 'AI-generated concept of the hotel entrance beside the coast',
      width: 756,
      height: 1344,
    },
    lobby: {
      src: '/ricos-hotel/hotel-lobby.jpeg',
      alt: 'AI-generated concept of the hotel lobby with a chandelier',
      width: 768,
      height: 1153,
    },
    deluxe: {
      src: '/ricos-hotel/room-single-concept.jpeg',
      alt: 'AI-generated concept of a guest room with a bed and coastal view',
      width: 768,
      height: 1024,
    },
    family: {
      src: '/ricos-hotel/room-twin-concept.jpeg',
      alt: 'AI-generated concept of a guest room with two beds',
      width: 768,
      height: 961,
    },
    suite: {
      src: '/ricos-hotel/room-deluxe-double-concept.jpeg',
      alt: 'AI-generated concept of a guest room with a large bed and sea view',
      width: 768,
      height: 1024,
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
      src: '/ricos-hotel/courtyard-pool.jpeg',
      alt: 'AI-generated concept of the hotel courtyard pool',
      width: 832,
      height: 768,
    },
  },
}
