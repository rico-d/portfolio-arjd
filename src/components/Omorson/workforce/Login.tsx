import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { readWorkforce } from './repository'
import { writeSession } from './session'
import { useAdminLogin } from './useAdminLogin'

export function LoginForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const [number, setNumber] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      if (!/^\d+$/.test(number.trim()) || Number(number) < 1 || Number(number) > 50) {
        throw new Error('Enter an employee number from 1 to 50.')
      }
      const employee = readWorkforce().employees.find((item) => item.number === Number(number))
      if (!employee) throw new Error('Employee number not found.')
      if (!employee.active) throw new Error('This employee number is inactive.')
      writeSession({ role: 'employee', employeeNumber: employee.number })
      navigate('/omorson/employee')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log in to the demo.')
    }
  }

  return (
    <>
      <p><strong>Demo only.</strong> This browser-only sample is not real authentication. Do not enter real personal data.</p>
      <form className="omorson__workForm" onSubmit={submit} noValidate>
        <label>Employee number (1–50)
          <input autoFocus={autoFocus} autoComplete="off" inputMode="numeric" pattern="[0-9]*" value={number} onChange={(event) => setNumber(event.target.value)} />
        </label>
        {error && <p className="omorson__workError" role="alert">{error}</p>}
        <button className="omorson__workPrimary" type="submit">Log in</button>
      </form>
    </>
  )
}

export default function Login({ role }: { role: 'employee' | 'admin' }) {
  const { login, error } = useAdminLogin()
  return (
    <section className="omorson__workspace omorson__login">
      <Link to="/omorson">← Back to Omorson</Link>
      <p className="omorson__sectionIndex">Omorson / {role} access</p>
      <h1>{role === 'employee' ? 'Employee time clock' : 'Admin sign in'}</h1>
      {role === 'employee' ? <LoginForm /> : (
        <>
          <p><strong>Demo only.</strong> Admin access is not secure authentication.</p>
          {error && <p className="omorson__workError" role="alert">{error}</p>}
          <button type="button" className="omorson__workPrimary" onClick={login}>Enter admin demo</button>
        </>
      )}
    </section>
  )
}
