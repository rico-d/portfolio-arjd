import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { readWorkforce, recordTime } from './repository'
import { readSession } from './session'
import { entriesForManilaDay, formatManilaClock, formatManilaDate, manilaDay } from './time'
import type { WorkforceData } from './types'
import Logout from './Logout'
import TimeHistory from './TimeHistory'

function initialData(): { data: WorkforceData | null; error: string } {
  try {
    return { data: readWorkforce(), error: '' }
  } catch (error) {
    return { data: null, error: error instanceof Error ? error.message : 'Could not load demo data.' }
  }
}

export default function TimeClock() {
  const [state, setState] = useState(initialData)
  const [now, setNow] = useState(() => new Date())
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  let number: number | undefined
  try {
    const session = readSession()
    if (session?.role === 'employee') number = session.employeeNumber
  } catch (err) {
    return <section className="omorson__workspace"><p role="alert">{err instanceof Error ? err.message : 'Could not read the demo session.'}</p><Logout /></section>
  }
  if (!state.data) {
    return <section className="omorson__workspace"><p role="alert">{state.error}</p><button type="button" onClick={() => setState(initialData())}>Try again</button> <Logout /></section>
  }
  const employee = state.data.employees.find((item) => item.number === number)
  if (!employee?.active) return <Navigate to="/omorson/login/employee" replace />
  const employeeNumber = employee.number
  const open = state.data.entries.some((entry) => entry.employeeNumber === employeeNumber && !entry.timeOut)
  const today = entriesForManilaDay(state.data.entries, employeeNumber, now)

  function record(action: 'in' | 'out') {
    try {
      const recordedAt = new Date()
      const data = recordTime(employeeNumber, action, recordedAt)
      setState({ data, error: '' })
      setNow(recordedAt)
      setError('')
      setMessage(`Time ${action === 'in' ? 'in' : 'out'} recorded at ${formatManilaClock(recordedAt)} Philippine time.`)
    } catch (err) {
      setMessage('')
      setError(err instanceof Error ? err.message : 'Could not record time.')
    }
  }

  return (
    <section className="omorson__workspace omorson__clockPage">
      <div className="omorson__workTop"><span className="omorson__sectionIndex">Omorson / Demo time clock</span><Logout /></div>
      <h1>{employee.firstName} {employee.lastName}</h1>
      <p>Employee #{employee.number}</p>
      <div className="omorson__clock" aria-label="Current Philippine time">{formatManilaClock(now)}</div>
      <p className="omorson__clockDate">{formatManilaDate(now)}<br /><strong>Philippine Time (UTC+8)</strong></p>
      <div className="omorson__clockActions">
        <button type="button" className="omorson__workPrimary" disabled={open} onClick={() => record('in')}>Time In</button>
        <button type="button" className="omorson__workSecondary" disabled={!open} onClick={() => record('out')}>Time Out</button>
      </div>
      {message && <p role="status">{message}</p>}
      {error && <p className="omorson__workError" role="alert">{error}</p>}
      <section className="omorson__today" aria-labelledby="omorson-today">
        <h2 id="omorson-today">Today’s records</h2>
        {today.length === 0 ? <p>No time records for today.</p> : (
          <ul>{today.map((entry) => <li key={entry.id}>
            <span>Time In: <strong>{formatManilaClock(new Date(entry.timeIn))}</strong> ({formatManilaDate(new Date(entry.timeIn))})</span>
            <span>Time Out: <strong>{entry.timeOut ? formatManilaClock(new Date(entry.timeOut)) : 'Open shift'}</strong>{entry.timeOut && ` (${formatManilaDate(new Date(entry.timeOut))})`}</span>
          </li>)}</ul>
        )}
      </section>
      <section className="omorson__today" aria-labelledby="omorson-history">
        <h2 id="omorson-history">Last four weeks</h2>
        <TimeHistory entries={state.data.entries} employeeNumber={employeeNumber} asOf={manilaDay(now)} />
      </section>
    </section>
  )
}
