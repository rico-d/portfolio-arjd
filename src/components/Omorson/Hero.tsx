import { useState, type KeyboardEvent } from 'react'
import { lifecycleStages } from './data'

export default function Hero() {
  const [selected, setSelected] = useState(0)

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % lifecycleStages.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + lifecycleStages.length) % lifecycleStages.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = lifecycleStages.length - 1
    else return
    event.preventDefault()
    setSelected(next)
    document.getElementById(`omorson-tab-${next}`)?.focus()
  }

  const stage = lifecycleStages[selected]

  return (
    <section className="omorson__hero" aria-labelledby="omorson-hero-title">
      <div className="omorson__container">
        <p className="omorson__eyebrow">Engineering • Procurement • Construction</p>
        <h1 id="omorson-hero-title">Industrial facilities, from first study to handover</h1>
        <div className="omorson__lifecycle">
          <div role="tablist" aria-label="Project lifecycle" className="omorson__tabs">
            {lifecycleStages.map((item, index) => (
              <button
                id={`omorson-tab-${index}`}
                key={item.name}
                type="button"
                role="tab"
                aria-selected={selected === index}
                aria-controls="omorson-tabpanel"
                tabIndex={selected === index ? 0 : -1}
                onClick={() => setSelected(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>{item.name}
              </button>
            ))}
          </div>
          <div id="omorson-tabpanel" role="tabpanel" aria-labelledby={`omorson-tab-${selected}`} className="omorson__stagePanel">
            <div>
              <p className="omorson__label">Selected stage</p>
              <h2>{stage.name}</h2>
              <p className="omorson__duration">Typical duration <strong>{stage.duration}</strong></p>
            </div>
            <ul>
              {stage.deliverables.map((deliverable) => <li key={deliverable}>{deliverable}</li>)}
            </ul>
          </div>
        </div>
        <figure className="omorson__heroImage">
          <img
            src="/omorson/images/site-pipeline.png"
            alt="Large industrial pipeline installation across an open construction site"
            width="1200"
            height="1800"
            loading="eager"
            fetchPriority="high"
          />
          <figcaption>Representative pipeline installation work</figcaption>
        </figure>
      </div>
    </section>
  )
}
