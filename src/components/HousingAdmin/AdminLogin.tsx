import AdminPanelSettings from '@mui/icons-material/AdminPanelSettings'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Alert, Button, Paper, Stack, TextField, Typography } from '@mui/material'

interface AdminLoginProps {
  apiMode: boolean
  loading: boolean
  error: string
  onSignIn: (email?: string, password?: string) => void
}

export default function AdminLogin({ apiMode, loading, error, onSignIn }: AdminLoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSignIn(email, password)
  }

  return (
    <Paper className="housing-panel housing-login" elevation={0}>
      <AdminPanelSettings className="housing-login__icon" />
      <Typography component="h2" variant="h4" fontWeight={700}>
        Admin sign in
      </Typography>
      <Typography color="text.secondary">
        {apiMode
          ? 'Sign in with your Housing admin account. The server verifies your role and account status.'
          : 'Use the demo identity to explore the fictional marketplace administration tools.'}
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {apiMode ? (
        <BoxForm
          email={email}
          password={password}
          loading={loading}
          setEmail={setEmail}
          setPassword={setPassword}
          onSubmit={submit}
        />
      ) : (
        <>
          <Alert severity="info">
            Demo mode only. This sign-in is simulated and does not authenticate or protect real accounts.
          </Alert>
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" spacing={2}>
            <Button variant="contained" onClick={() => onSignIn()} disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in as demo admin'}
            </Button>
            <Typography variant="body2" color="text.secondary">
              Robin Admin · robin.admin@example.test
            </Typography>
          </Stack>
        </>
      )}
    </Paper>
  )
}

function BoxForm({
  email,
  password,
  loading,
  setEmail,
  setPassword,
  onSubmit,
}: {
  email: string
  password: string
  loading: boolean
  setEmail: (value: string) => void
  setPassword: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  return (
    <Stack component="form" spacing={2} onSubmit={onSubmit} sx={{ width: '100%', maxWidth: 440 }}>
      <TextField
        label="Admin email"
        type="email"
        autoComplete="username"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <Button type="submit" variant="contained" disabled={loading}>
        {loading ? 'Signing in…' : 'Sign in'}
      </Button>
    </Stack>
  )
}
