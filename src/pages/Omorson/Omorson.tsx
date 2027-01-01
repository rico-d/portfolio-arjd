import Header from '../../components/Omorson/Header'
import Hero from '../../components/Omorson/Hero'
import About from '../../components/Omorson/About'
import Services from '../../components/Omorson/Services'
import Materials from '../../components/Omorson/Materials'
import Projects from '../../components/Omorson/Projects'
import Safety from '../../components/Omorson/Safety'
import News from '../../components/Omorson/News'
import Careers from '../../components/Omorson/Careers'
import Contact from '../../components/Omorson/Contact'
import { Link, Navigate, Route, Routes, useMatch } from 'react-router-dom'
import type { ReactNode } from 'react'
import Login from '../../components/Omorson/workforce/Login'
import TimeClock from '../../components/Omorson/workforce/TimeClock'
import Admin from '../../components/Omorson/workforce/Admin'
import { readSession } from '../../components/Omorson/workforce/session'
import './Omorson.scss'

function PublicSite() {
  return (
    <>
      <Header />
      <Hero />
      <About />
      <Services />
      <Materials />
      <Projects />
      <Safety />
      <News />
      <Careers />
      <Contact />
    </>
  )
}

function RequireRole({ role, children }: { role: 'employee' | 'admin'; children: ReactNode }) {
  try {
    const session = readSession()
    if (session?.role !== role) return <Navigate to={`/omorson/login/${role}`} replace />
    return children
  } catch (error) {
    return <section className="omorson__workspace"><p role="alert">{error instanceof Error ? error.message : 'Could not read the demo session.'}</p><Link to="/omorson">Return to Omorson</Link></section>
  }
}

export default function Omorson() {
  const isAdmin = useMatch('/omorson/admin')
  const isEmployee = useMatch('/omorson/employee')
  return (
    <main className={isAdmin ? 'omorson omorson--admin' : isEmployee ? 'omorson omorson--employee' : 'omorson'}>
      <Routes>
        <Route index element={<PublicSite />} />
        <Route path="login/employee" element={<Login role="employee" />} />
        <Route path="login/admin" element={<Login role="admin" />} />
        <Route path="employee" element={<RequireRole role="employee"><TimeClock /></RequireRole>} />
        <Route path="admin" element={<RequireRole role="admin"><Admin /></RequireRole>} />
        <Route path="*" element={<section className="omorson__workspace"><h1>Page not found</h1><Link to="/omorson">Return to Omorson</Link></section>} />
      </Routes>
    </main>
  )
}
