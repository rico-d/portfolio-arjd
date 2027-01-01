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
import './Omorson.scss'

export default function Omorson() {
  return (
    <main className="omorson">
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
    </main>
  )
}
