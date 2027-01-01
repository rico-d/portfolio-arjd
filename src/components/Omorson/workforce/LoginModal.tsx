import { useState } from 'react'
import { LoginForm } from './Login'
import { useAdminLogin } from './useAdminLogin'
import Modal from './Modal'

export default function LoginModal({ onClose }: { onClose: () => void }) {
  const [role, setRole] = useState<'employee' | null>(null)
  const [hasSelectedRole, setHasSelectedRole] = useState(false)
  const { login, error } = useAdminLogin()

  return (
    <Modal title="Log in" onClose={onClose}>
      {role === null ? (
        <>
          <p>Demo only. Choose how you would like to log in.</p>
          <div className="omorson__loginChoices">
            <button type="button" className="omorson__workPrimary" autoFocus={hasSelectedRole} onClick={() => { setHasSelectedRole(true); setRole('employee') }}>Employee</button>
            <button type="button" className="omorson__workSecondary" onClick={login}>Admin</button>
          </div>
          {error && <p className="omorson__workError" role="alert">{error}</p>}
        </>
      ) : (
        <>
          <button type="button" className="omorson__roleBack" onClick={() => setRole(null)}>← Choose another role</button>
          <h3>Employee sign in</h3>
          <LoginForm autoFocus />
        </>
      )}
      <button type="button" className="omorson__workSecondary omorson__loginClose" onClick={onClose}>Close</button>
    </Modal>
  )
}
