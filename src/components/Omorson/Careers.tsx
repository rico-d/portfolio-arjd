import { useState } from 'react'
import { openings } from './data'

export default function Careers() {
  const disciplines = ['All', ...Array.from(new Set(openings.map((opening) => opening.discipline)))]
  const [discipline, setDiscipline] = useState('All')
  const filtered = discipline === 'All' ? openings : openings.filter((opening) => opening.discipline === discipline)

  return (
    <section id="careers" className="omorson__section" aria-labelledby="omorson-careers-title">
      <div className="omorson__container">
        <p className="omorson__sectionIndex">06 / Careers</p>
        <h2 id="omorson-careers-title">Build with a connected team</h2>
        <label className="omorson__careerFilter">Filter by discipline
          <select value={discipline} onChange={(event) => setDiscipline(event.target.value)}>
            {disciplines.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <div className="omorson__jobList">
          {filtered.map((opening) => (
            <article key={opening.title}>
              <h3>{opening.title}</h3>
              <p>{opening.discipline}</p>
              <p>{opening.location}</p>
              <p>{opening.type}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
