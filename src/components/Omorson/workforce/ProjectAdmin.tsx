import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { MATERIALS_KEY, readMaterials, type CatalogMaterial } from '../materialRepository'
import Modal from './Modal'
import Pagination from './Pagination'
import { ensureProjects, saveProject, deleteProject } from './projectRepository'
import { isProjectDate } from './projectValidation'
import { PAGE_SIZE, usePagination } from './usePagination'
import type { OmorsonProject, WorkforceData } from './types'
import './ProjectAdmin.scss'

type Dialog = { kind: 'add' } | { kind: 'edit'; original: OmorsonProject } | { kind: 'delete'; original: OmorsonProject }
type MaterialState = { materials: CatalogMaterial[] | null; error: string }

function loadMaterials(): MaterialState {
  try {
    return { materials: readMaterials(), error: '' }
  } catch (error) {
    return { materials: null, error: error instanceof Error ? error.message : 'Could not load the materials catalogue.' }
  }
}

function copyProject(project: OmorsonProject): OmorsonProject {
  return {
    ...project,
    materials: project.materials.map((material) => ({ ...material })),
    assignments: project.assignments.map((assignment) => ({ ...assignment, offsiteDates: [...assignment.offsiteDates] })),
  }
}

function validateProject(project: OmorsonProject): string {
  if (!project.name.trim()) return 'Enter a project name.'
  if (!isProjectDate(project.startDate) || !isProjectDate(project.endDate)) return 'Enter valid project start and end dates.'
  if (project.startDate > project.endDate) return 'The end date must be on or after the start date.'
  if (project.materials.some((material) => !Number.isFinite(material.quantity) || material.quantity <= 0)) return 'Material quantities must be positive.'
  if (project.assignments.some((assignment) => assignment.offsiteDates.some((date) =>
    !isProjectDate(date) || date < project.startDate || date > project.endDate))) {
    return 'Offsite dates must be within the project dates. Remove conflicting dates or change the project dates.'
  }
  return ''
}

export default function ProjectAdmin({ data, onChange }: { data: WorkforceData; onChange: (data: WorkforceData) => void }) {
  const [catalogue, setCatalogue] = useState(loadMaterials)
  const [initializationError, setInitializationError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [form, setForm] = useState<OmorsonProject>({ id: '', name: '', startDate: '', endDate: '', materials: [], assignments: [] })
  const [materialId, setMaterialId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [employeeNumber, setEmployeeNumber] = useState('')
  const [offsiteInputs, setOffsiteInputs] = useState<Record<number, string>>({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reloadError, setReloadError] = useState('')

  useEffect(() => {
    if (data.projects !== undefined) return
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      try {
        const next = ensureProjects()
        if (!cancelled) onChange(next)
      } catch (err) {
        if (!cancelled) setInitializationError(err instanceof Error ? err.message : 'Could not initialize projects.')
      }
    })
    return () => { cancelled = true }
  }, [data.projects, onChange, attempt])

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === MATERIALS_KEY || event.key === null) setCatalogue(loadMaterials())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const closeDialog = useCallback(() => {
    setDialog(null)
    setError('')
  }, [])
  const projects = data.projects ?? []
  const filtered = projects.filter((project) => project.name.toLowerCase().includes(query.trim().toLowerCase()))
  const pagination = usePagination(filtered)
  const selected = projects.find((project) => project.id === selectedId)
  const availableMaterials = (catalogue.materials ?? []).filter((material) => !form.materials.some((item) => item.materialId === material.id))
  const availableEmployees = data.employees.filter((employee) => !form.assignments.some((item) => item.employeeNumber === employee.number))

  function openForm(project?: OmorsonProject) {
    setForm(project ? copyProject(project) : { id: '', name: '', startDate: '', endDate: '', materials: [], assignments: [] })
    setMaterialId('')
    setQuantity('1')
    setEmployeeNumber('')
    setOffsiteInputs({})
    setError('')
    setMessage('')
    setCatalogue(loadMaterials())
    setDialog(project ? { kind: 'edit', original: copyProject(project) } : { kind: 'add' })
  }

  function addMaterial() {
    const amount = Number(quantity)
    if (!availableMaterials.some((item) => item.id === materialId)) {
      setError('Select an available material.')
      return
    }
    if (!quantity.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Enter a positive material quantity.')
      return
    }
    setForm((current) => ({ ...current, materials: [...current.materials, { materialId, quantity: amount }] }))
    setMaterialId('')
    setQuantity('1')
    setError('')
  }

  function addEmployee() {
    const number = Number(employeeNumber)
    if (!employeeNumber || !availableEmployees.some((employee) => employee.number === number)) {
      setError('Select an available employee.')
      return
    }
    setForm((current) => ({ ...current, assignments: [...current.assignments, { employeeNumber: number, offsiteDates: [] }] }))
    setEmployeeNumber('')
    setError('')
  }

  function addOffsiteDate(number: number) {
    const date = offsiteInputs[number] ?? ''
    const assignment = form.assignments.find((item) => item.employeeNumber === number)
    if (!isProjectDate(form.startDate) || !isProjectDate(form.endDate) || form.startDate > form.endDate) {
      setError('Enter valid project dates before adding offsite dates.')
    } else if (!isProjectDate(date) || date < form.startDate || date > form.endDate) {
      setError('Choose an offsite date within the project dates, inclusive.')
    } else if (assignment?.offsiteDates.includes(date)) {
      setError('That offsite date is already marked for this employee.')
    } else if (assignment) {
      setForm((current) => ({
        ...current,
        assignments: current.assignments.map((item) => item.employeeNumber === number
          ? { ...item, offsiteDates: [...item.offsiteDates, date].sort() } : item),
      }))
      setOffsiteInputs((current) => ({ ...current, [number]: '' }))
      setError('')
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dialog || dialog.kind === 'delete') return
    const validationError = validateProject(form)
    if (validationError) {
      setError(validationError)
      return
    }
    try {
      const project = { ...form, id: dialog.kind === 'edit' ? dialog.original.id : crypto.randomUUID(), name: form.name.trim() }
      const next = saveProject(project, dialog.kind === 'edit' ? dialog.original : undefined)
      onChange(next)
      setSelectedId(project.id)
      const index = (next.projects ?? []).filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase())).findIndex((item) => item.id === project.id)
      if (index >= 0) pagination.setPage(Math.floor(index / PAGE_SIZE) + 1)
      setMessage(`${dialog.kind === 'edit' ? 'Project updated.' : 'Project added.'}${index < 0 ? ' Adjust the search to see it in the list.' : ''}`)
      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this project.')
    }
  }

  function confirmDelete(original: OmorsonProject) {
    try {
      const next = deleteProject(original)
      onChange(next)
      setSelectedId((current) => current === original.id ? null : current)
      setMessage('Project deleted.')
      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete this project.')
    }
  }

  function reloadProjects() {
    try {
      onChange(ensureProjects())
      setReloadError('')
      setMessage('Projects reloaded.')
    } catch (err) {
      setReloadError(err instanceof Error ? err.message : 'Could not reload projects.')
    }
  }

  function employeeLabel(number: number): string {
    const employee = data.employees.find((item) => item.number === number)
    return employee ? `#${number} ${employee.firstName} ${employee.lastName}${employee.active ? '' : ' (inactive)'}` : `Employee #${number} (unavailable)`
  }

  function materialLabel(id: string): string {
    const material = catalogue.materials?.find((item) => item.id === id)
    return material ? `${material.description} (${material.unit})` : `Material ${id} (unavailable)`
  }

  return (
    <section className="omorson-projectAdmin" aria-labelledby="omorson-admin-projects">
      <h2 id="omorson-admin-projects" tabIndex={-1}>Projects</h2>
      <p>Demo only. Projects, materials and assignments are stored in this browser; this is not live project tracking or inventory.</p>
      {data.projects === undefined ? (
        initializationError ? <div><p role="alert">{initializationError}</p><button type="button" onClick={() => { setInitializationError(''); setAttempt((value) => value + 1) }}>Try again</button></div> : <p role="status">Loading projects…</p>
      ) : (
        <>
          <div className="omorson__workActions">
            <button type="button" className="omorson__workPrimary" onClick={() => openForm()}>Add project</button>
            <button type="button" className="omorson__workSecondary" onClick={reloadProjects}>Reload projects</button>
          </div>
          {message && <p role="status">{message}</p>}
          {reloadError && <p role="alert">{reloadError}</p>}
          {catalogue.error && <div><p role="alert">{catalogue.error}</p><button type="button" onClick={() => setCatalogue(loadMaterials())}>Retry materials catalogue</button></div>}
          <label className="omorson-projectAdmin__search">Search projects<input type="search" value={query} onChange={(event) => { setQuery(event.target.value); pagination.setPage(1) }} /></label>
          <p>{filtered.length} {filtered.length === 1 ? 'project' : 'projects'} found</p>
          {filtered.length === 0 ? <p>{projects.length === 0 ? 'No projects yet.' : 'No projects match your search.'}</p> : (
            <ul className="omorson-projectAdmin__list">
              {pagination.items.map((project) => (
                <li key={project.id}>
                  <div><strong>{project.name}</strong><span>{project.startDate} – {project.endDate}</span></div>
                  <button type="button" aria-label={`Manage project ${project.name}`} aria-pressed={selectedId === project.id} onClick={() => setSelectedId(project.id)}>Manage</button>
                </li>
              ))}
            </ul>
          )}
          {filtered.length > 0 && <Pagination label="Projects" page={pagination.page} totalPages={pagination.totalPages} onChange={pagination.setPage} />}
          {selected && (
            <section className="omorson-projectAdmin__detail" aria-label={`Project details: ${selected.name}`}>
              <h3>{selected.name}</h3>
              <p>{selected.startDate} – {selected.endDate}</p>
              <h4>Materials</h4>
              {selected.materials.length ? <ul>{selected.materials.map((item) => <li key={item.materialId}>{materialLabel(item.materialId)}: {item.quantity}</li>)}</ul> : <p>No materials assigned.</p>}
              <h4>Employees and offsite dates</h4>
              {selected.assignments.length ? <ul>{selected.assignments.map((item) => <li key={item.employeeNumber}>{employeeLabel(item.employeeNumber)}: {item.offsiteDates.length ? item.offsiteDates.join(', ') : 'No offsite dates'}</li>)}</ul> : <p>No employees assigned.</p>}
              <div className="omorson__workActions">
                <button type="button" className="omorson__workPrimary" onClick={() => openForm(selected)}>Edit project and assignments</button>
                <button type="button" className="omorson__workSecondary" onClick={() => { setError(''); setMessage(''); setDialog({ kind: 'delete', original: copyProject(selected) }) }}>Delete project</button>
              </div>
            </section>
          )}
        </>
      )}
      {dialog && (
        <Modal title={dialog.kind === 'add' ? 'Add project' : dialog.kind === 'edit' ? 'Edit project' : 'Delete project?'} onClose={closeDialog} fallbackFocusId="omorson-admin-projects">
          {dialog.kind === 'delete' ? (
            <>
              <p>Delete {dialog.original.name} and its project assignments? Employees and catalogue materials will not be deleted.</p>
              {error && <p className="omorson__workError" role="alert">{error}</p>}
              <div className="omorson__workActions"><button type="button" className="omorson__workSecondary" onClick={closeDialog}>Cancel</button><button type="button" className="omorson__workPrimary" onClick={() => confirmDelete(dialog.original)}>Delete project</button></div>
            </>
          ) : (
            <form className="omorson__workForm omorson-projectAdmin__form" onSubmit={submit} noValidate>
              <label>Project name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
              <label>Start date<input type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} required /></label>
              <label>End date<input type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} required /></label>
              <fieldset>
                <legend>Materials</legend>
                {catalogue.error && <div><p role="alert">{catalogue.error}</p><button type="button" onClick={() => setCatalogue(loadMaterials())}>Retry materials catalogue</button></div>}
                {form.materials.length === 0 ? <p>No materials assigned.</p> : (
                  <ul className="omorson-projectAdmin__items">{form.materials.map((item) => (
                    <li key={item.materialId}><span>{materialLabel(item.materialId)} — {item.quantity}</span><button type="button" aria-label={`Remove ${materialLabel(item.materialId)}`} onClick={() => setForm({ ...form, materials: form.materials.filter((material) => material.materialId !== item.materialId) })}>Remove</button></li>
                  ))}</ul>
                )}
                <label>Material<select value={materialId} onChange={(event) => setMaterialId(event.target.value)} disabled={!catalogue.materials}><option value="">Select a material</option>{availableMaterials.map((material) => <option key={material.id} value={material.id}>{material.description} ({material.unit})</option>)}</select></label>
                <label>Quantity<input type="number" min="0" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
                <button type="button" onClick={addMaterial} disabled={!catalogue.materials || availableMaterials.length === 0}>Add material</button>
              </fieldset>
              <fieldset>
                <legend>Employees and offsite dates</legend>
                <p>Mark individual dates when an employee is not needed on site.</p>
                {form.assignments.length === 0 && <p>No employees assigned.</p>}
                {form.assignments.map((assignment) => (
                  <div className="omorson-projectAdmin__assignment" key={assignment.employeeNumber}>
                    <div className="omorson-projectAdmin__itemHeader"><strong>{employeeLabel(assignment.employeeNumber)}</strong><button type="button" aria-label={`Remove ${employeeLabel(assignment.employeeNumber)} from project`} onClick={() => setForm({ ...form, assignments: form.assignments.filter((item) => item.employeeNumber !== assignment.employeeNumber) })}>Remove employee</button></div>
                    <p>Offsite dates</p>
                    {assignment.offsiteDates.length === 0 ? <p>None marked.</p> : <ul className="omorson-projectAdmin__items">{assignment.offsiteDates.map((date) => (
                      <li key={date}><time dateTime={date}>{date}</time><button type="button" aria-label={`Remove offsite date ${date} for ${employeeLabel(assignment.employeeNumber)}`} onClick={() => setForm({ ...form, assignments: form.assignments.map((item) => item.employeeNumber === assignment.employeeNumber ? { ...item, offsiteDates: item.offsiteDates.filter((value) => value !== date) } : item) })}>Remove</button></li>
                    ))}</ul>}
                    <label>Offsite date for {employeeLabel(assignment.employeeNumber)}<input type="date" min={form.startDate || undefined} max={form.endDate || undefined} value={offsiteInputs[assignment.employeeNumber] ?? ''} onChange={(event) => setOffsiteInputs({ ...offsiteInputs, [assignment.employeeNumber]: event.target.value })} /></label>
                    <button type="button" onClick={() => addOffsiteDate(assignment.employeeNumber)}>Mark offsite date</button>
                  </div>
                ))}
                <label>Employee<select value={employeeNumber} onChange={(event) => setEmployeeNumber(event.target.value)}><option value="">Select an employee</option>{availableEmployees.map((employee) => <option key={employee.number} value={employee.number}>{employeeLabel(employee.number)}</option>)}</select></label>
                <button type="button" onClick={addEmployee} disabled={availableEmployees.length === 0}>Add employee</button>
              </fieldset>
              {error && <p className="omorson__workError" role="alert">{error}</p>}
              <div className="omorson__workActions"><button type="submit" className="omorson__workPrimary">Save project</button><button type="button" className="omorson__workSecondary" onClick={closeDialog}>Cancel</button></div>
            </form>
          )}
        </Modal>
      )}
    </section>
  )
}
