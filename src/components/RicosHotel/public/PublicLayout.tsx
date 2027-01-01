import { Link, NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import { HOTEL_CONFIG } from '../config'

interface PublicLayoutProps {
  children: ReactNode
}

const links = [
  ['/', 'Home'],
  ['/rooms', 'Rooms'],
  ['/restaurant', 'Dining'],
  ['/meetings', 'Meetings'],
  ['/gallery', 'Gallery'],
  ['/offers', 'Offers'],
  ['/about', 'About'],
  ['/location', 'Location'],
  ['/contact', 'Contact'],
] as const

export default function PublicLayout({ children }: PublicLayoutProps) {
  return (
    <div className="hotel-app">
      <a className="hotel-skip" href="#hotel-main">Skip to main content</a>
      <div className="hotel-demo-bar" role="note">{HOTEL_CONFIG.demoNotice}</div>
      <header className="hotel-header">
        <Link className="hotel-brand" to="/ricos-hotel" aria-label="Rico's Hotel home">
          <span className="hotel-brand__mark" aria-hidden="true">RH</span>
          <span>
            <strong>Rico’s</strong>
            <small>Hotel · Philippines</small>
          </span>
        </Link>
        <nav className="hotel-nav" aria-label="Hotel navigation">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to === '/' ? '/ricos-hotel' : `/ricos-hotel${to}`}
              end={to === '/'}
            >
              {label}
            </NavLink>
          ))}
          <NavLink className="hotel-nav__faq" to="/ricos-hotel/faqs">FAQs</NavLink>
        </nav>
        <Link className="hotel-book" to="/ricos-hotel/rooms">Book Now</Link>
      </header>
      <main id="hotel-main" className="hotel-main">{children}</main>
      <footer className="hotel-footer">
        <div>
          <strong>Rico’s Hotel</strong>
          <p>Cebu, Philippines · Fictional portfolio property</p>
        </div>
        <div className="hotel-footer__links">
          <Link to="/ricos-hotel/policies">Policies</Link>
          <Link to="/ricos-hotel/faqs">FAQs</Link>
          <Link to="/ricos-hotel/admin">Admin demo</Link>
          <Link to="/">Portfolio</Link>
        </div>
        <p className="hotel-footer__notice">Demo only. No real reservation or payment can be made.</p>
      </footer>
    </div>
  )
}
