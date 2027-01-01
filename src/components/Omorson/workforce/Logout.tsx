import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { clearSession } from './session'

export default function Logout() {
  const [error, setError] = useState('')
  const navigate = useNavigate()
  function logout() {
    try {
      clearSession()
      navigate('/omorson')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log out.')
    }
  }
  return <div><button type="button" className="omorson__workSecondary" onClick={logout}>Log out</button>{error && <p role="alert">{error}</p>}</div>
}
