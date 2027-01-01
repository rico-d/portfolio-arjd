import type { DemoSession } from './types'

const SESSION_KEY = 'omorson:session:v1'

export function readSession(): DemoSession | null {
  let raw: string | null
  try {
    raw = window.sessionStorage.getItem(SESSION_KEY)
  } catch {
    throw new Error('Cannot read the demo session. Check browser storage settings.')
  }
  if (raw === null) return null
  try {
    const session: unknown = JSON.parse(raw)
    if (typeof session === 'object' && session !== null && 'role' in session) {
      if (session.role === 'admin') return { role: 'admin' }
      if (session.role === 'employee' && 'employeeNumber' in session &&
          typeof session.employeeNumber === 'number' && Number.isInteger(session.employeeNumber) &&
          session.employeeNumber >= 1 && session.employeeNumber <= 50) {
        return { role: 'employee', employeeNumber: session.employeeNumber }
      }
    }
  } catch {
    throw new Error('The saved demo session is invalid. Clear this site’s session storage to continue.')
  }
  throw new Error('The saved demo session is invalid. Clear this site’s session storage to continue.')
}

export function writeSession(session: DemoSession): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    throw new Error('Cannot save the demo session. Check browser storage settings.')
  }
}

export function clearSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    throw new Error('Could not log out. Check browser storage settings and try again.')
  }
}
