import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import OmorsonMark from './OmorsonMark'
import LoginModal from './workforce/LoginModal'

const links = ['About', 'Services', 'Materials', 'Projects', 'Safety', 'News', 'Careers', 'Contact']

export default function Header() {
  const [open, setOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const closeLogin = useCallback(() => setLoginOpen(false), [])

  return (
    <header className="omorson__header">
      <div className="omorson__headerInner">
        <Link className="omorson__brandLink" to="/omorson" aria-label="Omorson home"><OmorsonMark /></Link>
        <button
          className="omorson__menuButton"
          type="button"
          aria-expanded={open}
          aria-controls="omorson-navigation"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
        <nav id="omorson-navigation" className={open ? 'omorson__nav is-open' : 'omorson__nav'} aria-label="Omorson sections">
          {links.map((label) => (
            <a key={label} href={`#${label.toLowerCase()}`} onClick={() => setOpen(false)}>{label}</a>
          ))}
          <button className="omorson__loginButton" type="button" onClick={() => setLoginOpen(true)}>Login</button>
          <Link className="omorson__back" to="/">Back to portfolio</Link>
        </nav>
      </div>
      {loginOpen && <LoginModal onClose={closeLogin} />}
    </header>
  )
}
