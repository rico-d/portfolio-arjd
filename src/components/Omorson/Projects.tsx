import { useEffect, useRef, useState } from 'react'
import { projects, type Project, type ProjectSector, type ProjectStatus } from './data'

const sectors: Array<'All' | ProjectSector> = ['All', 'Power', 'Renewables', 'Process', 'Infrastructure']
const statuses: Array<'All' | ProjectStatus> = ['All', 'Operating', 'In development', 'Commissioning']

export default function Projects() {
  const [sector, setSector] = useState<(typeof sectors)[number]>('All')
  const [status, setStatus] = useState<(typeof statuses)[number]>('All')
  const [selected, setSelected] = useState<Project | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const openerRef = useRef<HTMLButtonElement | null>(null)

  const filtered = projects.filter((project) =>
    (sector === 'All' || project.sector === sector) &&
    (status === 'All' || project.status === status),
  )

  useEffect(() => {
    if (!selected) return
    const dialog = dialogRef.current
    dialog?.querySelector<HTMLButtonElement>('button')?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null)
      if (event.key !== 'Tab' || !dialog) return
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button, [href], [tabindex]:not([tabindex="-1"])'))
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      openerRef.current?.focus()
    }
  }, [selected])

  const openProject = (project: Project, opener: HTMLButtonElement) => {
    openerRef.current = opener
    setSelected(project)
  }

  return (
    <section id="projects" className="omorson__section" aria-labelledby="omorson-projects-title">
      <div className="omorson__container">
        <p className="omorson__sectionIndex">03 / Projects</p>
        <h2 id="omorson-projects-title">Selected project concepts</h2>
        <div className="omorson__filters" aria-label="Project filters">
          <label>Sector
            <select value={sector} onChange={(event) => setSector(event.target.value as (typeof sectors)[number])}>
              {sectors.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>Status
            <select value={status} onChange={(event) => setStatus(event.target.value as (typeof statuses)[number])}>
              {statuses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>
        {filtered.length ? (
          <div className="omorson__projectTable" role="table" aria-label="Fictional projects">
            <div className="omorson__projectHead" role="row">
              <span role="columnheader">Project</span><span role="columnheader">Region</span>
              <span role="columnheader">Capacity</span><span role="columnheader">Year</span><span role="columnheader">Status</span>
            </div>
            {filtered.map((project) => (
              <div className="omorson__projectRow" role="row" key={project.id}>
                <button type="button" role="rowheader" onClick={(event) => openProject(project, event.currentTarget)}>{project.name}</button>
                <span>{project.region}</span><span>{project.capacity}</span><span>{project.year}</span>
                <span><span className="omorson__status">{project.status}</span></span>
              </div>
            ))}
          </div>
        ) : (
          <div className="omorson__empty" role="status">No fictional projects match these filters.</div>
        )}
      </div>
      {selected && (
        <div className="omorson__dialogBackdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelected(null)
        }}>
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="omorson-project-dialog-title" className="omorson__dialog">
            <button type="button" className="omorson__dialogClose" aria-label="Close project details" onClick={() => setSelected(null)}>Close</button>
            <p className="omorson__sectionIndex">{selected.sector} / {selected.status}</p>
            <h2 id="omorson-project-dialog-title">{selected.name}</h2>
            <p>{selected.summary}</p>
            <dl><div><dt>Region</dt><dd>{selected.region}</dd></div><div><dt>Capacity</dt><dd>{selected.capacity}</dd></div><div><dt>Year</dt><dd>{selected.year}</dd></div></dl>
            <h3>Sample scope</h3>
            <ul>{selected.scope.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        </div>
      )}
    </section>
  )
}
