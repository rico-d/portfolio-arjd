import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { writeSession } from './session'

export function useAdminLogin() {
  const [error, setError] = useState('')
  const navigate = useNavigate()
  function login() {
    try {
      writeSession({ role: 'admin' })
      navigate('/omorson/admin')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log in to the demo.')
    }
  }
  return { login, error }
}
