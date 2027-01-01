import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Logout from './Logout'
import Modal from './Modal'
import Pagination from './Pagination'
import TimeCalendar from './TimeCalendar'
import { usePagination } from './usePagination'
import { deleteEmployee, readWorkforce, saveEmployee, WORKFORCE_KEY } from './repository'
import { resetDemoWorkforce } from './projectRepository'
import ProjectAdmin from './ProjectAdmin'
import { manilaDay } from './time'
import { DEPARTMENTS, type Employee, type WorkforceData } from './types'
import MaterialAdmin from '../MaterialAdmin'

type Dialog = { kind: 'add' } | { kind: 'edit'; originalNumber: number } | { kind: 'delete'; employee: Employee } | { kind: 'reset' }

function initialData(): { data: WorkforceData | null; error: string } {
  try {
    return { data: readWorkforce(), error: '' }
  } catch (error) {
    return { data: null, error: error instanceof Error ? error.message : 'Could not load demo data.' }
  }
}

function EmployeeTimeRecords({ employee, data, expanded, onToggle }: {
  employee: Employee
  data: WorkforceData
  expanded: boolean
  onToggle: () => void
}) {
  const count = data.entries.filter((entry) => entry.employeeNumber === employee.number).length
  return (
    <div className="omorson__employeeHistory">
      <button type="button" className="omorson__historyToggle" aria-expanded={expanded} aria-controls={expanded ? `employee-history-${employee.number}` : undefined} onClick={onToggle}>
        <strong>#{employee.number} {employee.firstName} {employee.lastName}</strong><span>{count} {count === 1 ? 'record' : 'records'}</span>
      </button>
    </div>
  )
}

export default function Admin() {
  const { search: locationSearch, hash } = useLocation()
  const requestedView = new URLSearchParams(locationSearch).get('view')
  const view = requestedView === 'materials' || requestedView === 'time-records' || requestedView === 'projects'
    ? requestedView
    : requestedView === 'roster' ? 'roster' : hash === '#omorson-admin-materials' ? 'materials' : 'roster'
  const contentRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState(initialData)
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('All')
  const [status, setStatus] = useState('All')
  const [sort, setSort] = useState('number')
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [form, setForm] = useState<Employee>({ number: 1, firstName: '', lastName: '', department: DEPARTMENTS[0], position: '', active: true })
  const [numberInput, setNumberInput] = useState('1')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [timeSearch, setTimeSearch] = useState('')
  const [expandedEmployee, setExpandedEmployee] = useState<number | null>(null)
  const [asOf, setAsOf] = useState(() => manilaDay(new Date()))
  useEffect(() => {
    const timer = window.setInterval(() => setAsOf(manilaDay(new Date())), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0
  }, [view])
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === WORKFORCE_KEY || event.key === null) setState(initialData())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const closeDialog = useCallback(() => {
    setDialog(null)
    setError('')
  }, [])

  const data = state.data
  const employees = data?.employees ?? []
  const availableNumber = Array.from({ length: 50 }, (_, index) => index + 1)
    .find((number) => !employees.some((employee) => employee.number === number))
  const query = search.trim().toLowerCase()
  const filtered = employees.filter((employee) => {
    const text = `${employee.number} ${employee.firstName} ${employee.lastName} ${employee.position}`.toLowerCase()
    return text.includes(query) && (department === 'All' || employee.department === department) &&
      (status === 'All' || (status === 'Active') === employee.active)
  }).sort((a, b) => sort === 'name'
    ? `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`) || a.number - b.number
    : a.number - b.number)
  const rosterPagination = usePagination(filtered)
  const timeQuery = timeSearch.trim().toLowerCase()
  const timeEmployees = employees.filter((employee) =>
    `${employee.number} ${employee.firstName} ${employee.lastName} ${employee.department} ${employee.position}`.toLowerCase().includes(timeQuery),
  ).sort((a, b) => a.number - b.number)
  const timePagination = usePagination(timeEmployees)
  const selectedEmployee = timePagination.items.find((employee) => employee.number === expandedEmployee)

  function openAdd() {
    if (availableNumber === undefined) return
    setForm({ number: availableNumber, firstName: '', lastName: '', department: DEPARTMENTS[0], position: '', active: true })
    setNumberInput(String(availableNumber))
    setMessage('')
    setDialog({ kind: 'add' })
  }

  function openEdit(employee: Employee) {
    setForm({ ...employee })
    setNumberInput(String(employee.number))
    setMessage('')
    setDialog({ kind: 'edit', originalNumber: employee.number })
  }

  function submitEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!/^\d+$/.test(numberInput.trim())) {
      setError('Enter an employee number from 1 to 50.')
      return
    }
    try {
      const next = saveEmployee({ ...form, number: Number(numberInput) }, dialog?.kind === 'edit' ? dialog.originalNumber : undefined)
      setState({ data: next, error: '' })
      setMessage(dialog?.kind === 'edit' ? 'Employee updated.' : 'Employee added.')
      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this employee.')
    }
  }

  function toggle(employee: Employee) {
    try {
      setState({ data: saveEmployee({ ...employee, active: !employee.active }, employee.number), error: '' })
      setError('')
      setMessage(`Employee ${employee.active ? 'deactivated' : 'reactivated'}.`)
    } catch (err) {
      setMessage('')
      setError(err instanceof Error ? err.message : 'Could not update this employee.')
    }
  }

  function confirm() {
    try {
      if (dialog?.kind === 'delete') {
        setState({ data: deleteEmployee(dialog.employee.number), error: '' })
        setMessage('Employee and their time entries deleted.')
      } else if (dialog?.kind === 'reset') {
        setState({ data: resetDemoWorkforce(), error: '' })
        setMessage('Demo data reset.')
      }
      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update demo data.')
    }
  }

  return (
    <section className="omorson__workspace omorson__admin omorson__adminShell">
      <header className="omorson__adminHeader">
        <div><p className="omorson__sectionIndex">Omorson / Demo administration</p><h1 id="omorson-admin-title" tabIndex={-1}>Admin workspace</h1></div>
        <Logout />
      </header>
      <p className="omorson__adminNotice">Demo only. Browser-local data; not secure authentication.</p>
      <nav className="omorson__adminNav" aria-label="Admin sections">
        <Link to="?view=roster" aria-current={view === 'roster' || view === 'time-records' ? 'page' : undefined}>Employees</Link>
        <Link to="?view=materials" aria-current={view === 'materials' ? 'page' : undefined}>Materials</Link>
        <Link to="?view=projects" aria-current={view === 'projects' ? 'page' : undefined}>Projects</Link>
      </nav>
      {(view === 'roster' || view === 'time-records') && (
        <nav className="omorson__adminSubnav" aria-label="Employees submenu">
          <Link to="?view=roster" aria-current={view === 'roster' ? 'page' : undefined}>Employee roster</Link>
          <Link to="?view=time-records" aria-current={view === 'time-records' ? 'page' : undefined}>Time records</Link>
        </nav>
      )}
      <div ref={contentRef} className="omorson__adminContent" role="region" aria-label="Admin content" tabIndex={0}>
        {view === 'materials' ? <MaterialAdmin /> : !data ? (
          <div><p role="alert">{state.error}</p><button type="button" onClick={() => setState(initialData())}>Try again</button></div>
        ) : view === 'projects' ? <ProjectAdmin data={data} onChange={(updated) => setState({ data: updated, error: '' })} /> : view === 'time-records' ? (
          <section className="omorson__timeWorkspace" aria-labelledby="omorson-admin-history">
            <div className="omorson__timeSidebar">
              <h2 id="omorson-admin-history">Employee time records</h2>
              <p>Select an employee to view their calendar.</p>
              <div className="omorson__rosterFilters omorson__timeFilters">
                <label>Search time records<input type="search" value={timeSearch} onChange={(event) => { setTimeSearch(event.target.value); timePagination.setPage(1); setExpandedEmployee(null) }} placeholder="Name, number, department or position" /></label>
              </div>
              <p>{timeEmployees.length} {timeEmployees.length === 1 ? 'employee' : 'employees'} found</p>
              {timeEmployees.length === 0 ? <p>No employees match this search.</p> : (
                <>
                  {timePagination.items.map((employee) => (
                    <EmployeeTimeRecords key={employee.number} employee={employee} data={data}
                      expanded={expandedEmployee === employee.number} onToggle={() => setExpandedEmployee((number) => number === employee.number ? null : employee.number)} />
                  ))}
                  <Pagination label="Time records" page={timePagination.page} totalPages={timePagination.totalPages} onChange={(page) => { timePagination.setPage(page); setExpandedEmployee(null) }} />
                </>
              )}
            </div>
            {selectedEmployee
              ? <TimeCalendar employee={selectedEmployee} entries={data.entries} asOf={asOf} />
              : <div className="omorson__calendarPlaceholder">Select an employee to see the last four weeks of time records.</div>}
          </section>
        ) : (
          <section aria-labelledby="omorson-employee-roster">
            <h2 id="omorson-employee-roster">Employee roster</h2>
            <div className="omorson__workActions">
              <button type="button" className="omorson__workPrimary" disabled={availableNumber === undefined} onClick={openAdd}>Add employee</button>
              <button type="button" className="omorson__workSecondary" onClick={() => { setError(''); setMessage(''); setDialog({ kind: 'reset' }) }}>Reset demo data</button>
            </div>
            <p>Resetting demo data restores employees, time records and projects. Materials are unchanged.</p>
            {availableNumber === undefined && <p>All 50 employee numbers are in use. Delete an employee to add another.</p>}
            {message && <p role="status">{message}</p>}
            {error && !dialog && <p className="omorson__workError" role="alert">{error}</p>}
            <div className="omorson__rosterFilters">
              <label>Search employees<input value={search} onChange={(event) => { setSearch(event.target.value); rosterPagination.setPage(1) }} placeholder="Name, number or position" /></label>
              <label>Department<select value={department} onChange={(event) => { setDepartment(event.target.value); rosterPagination.setPage(1) }}><option>All</option>{DEPARTMENTS.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Status<select value={status} onChange={(event) => { setStatus(event.target.value); rosterPagination.setPage(1) }}><option>All</option><option>Active</option><option>Inactive</option></select></label>
              <label>Sort by<select value={sort} onChange={(event) => { setSort(event.target.value); rosterPagination.setPage(1) }}><option value="number">Number</option><option value="name">Name</option></select></label>
            </div>
            <p>{filtered.length} {filtered.length === 1 ? 'employee' : 'employees'} found</p>
            <div className="omorson__rosterScroll" tabIndex={0} role="region" aria-label="Employee roster table">
              <table>
                <thead><tr><th scope="col">Number</th><th scope="col">Name</th><th scope="col">Department</th><th scope="col">Position</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
                <tbody>{rosterPagination.items.map((employee) => (
                  <tr key={employee.number}>
                    <td>{employee.number}</td><th scope="row">{employee.firstName} {employee.lastName}</th><td>{employee.department}</td><td>{employee.position}</td><td>{employee.active ? 'Active' : 'Inactive'}</td>
                    <td><div className="omorson__rowActions">
                      <button type="button" aria-label={`Edit ${employee.firstName} ${employee.lastName}`} onClick={() => openEdit(employee)}>Edit</button>
                      <button type="button" aria-label={`${employee.active ? 'Deactivate' : 'Reactivate'} ${employee.firstName} ${employee.lastName}`} onClick={() => toggle(employee)}>{employee.active ? 'Deactivate' : 'Reactivate'}</button>
                      <button type="button" aria-label={`Delete ${employee.firstName} ${employee.lastName}`} onClick={() => { setError(''); setMessage(''); setDialog({ kind: 'delete', employee }) }}>Delete</button>
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            {filtered.length === 0 ? <p>No employees match these filters.</p> : (
              <Pagination label="Employees" page={rosterPagination.page} totalPages={rosterPagination.totalPages} onChange={rosterPagination.setPage} />
            )}
          </section>
        )}
      </div>
      {dialog && (
        <Modal title={dialog.kind === 'add' ? 'Add employee' : dialog.kind === 'edit' ? 'Edit employee' : dialog.kind === 'delete' ? 'Delete employee?' : 'Reset demo data?'} onClose={closeDialog} fallbackFocusId="omorson-admin-title">
          {dialog.kind === 'add' || dialog.kind === 'edit' ? (
            <form className="omorson__workForm" onSubmit={submitEmployee} noValidate>
              <label>Employee number (1–50)<input inputMode="numeric" value={numberInput} onChange={(event) => setNumberInput(event.target.value)} /></label>
              <label>First name<input value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} /></label>
              <label>Last name<input value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} /></label>
              <label>Department<select value={form.department} onChange={(event) => {
                const next = DEPARTMENTS.find((item) => item === event.target.value)
                if (next) setForm({ ...form, department: next })
                else setError('Select a valid department.')
              }}>{DEPARTMENTS.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Position<input value={form.position} onChange={(event) => setForm({ ...form, position: event.target.value })} /></label>
              {error && <p className="omorson__workError" role="alert">{error}</p>}
              <div className="omorson__workActions"><button type="submit" className="omorson__workPrimary">Save employee</button><button type="button" className="omorson__workSecondary" onClick={closeDialog}>Cancel</button></div>
            </form>
          ) : (
            <>
              <p>{dialog.kind === 'delete' ? `Delete ${dialog.employee.firstName} ${dialog.employee.lastName}, all their time entries and project assignments?` : 'Restore all 50 fictional employees, sample time entries and projects? Recorded time entries and project changes will be lost. Materials are unchanged. This cannot be undone.'}</p>
              {error && <p className="omorson__workError" role="alert">{error}</p>}
              <div className="omorson__workActions"><button type="button" className="omorson__workSecondary" onClick={closeDialog}>Cancel</button><button type="button" className="omorson__workPrimary" onClick={confirm}>{dialog.kind === 'delete' ? 'Delete employee' : 'Reset demo data'}</button></div>
            </>
          )}
        </Modal>
      )}
    </section>
  )
}
