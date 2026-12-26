import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import ArrowBack from '@mui/icons-material/ArrowBack'
import Logout from '@mui/icons-material/Logout'
import { Alert, AppBar, Box, Button, Container, Paper, Stack, TextField, Toolbar, Typography } from '@mui/material'
import { useNavigate, useSearchParams } from 'react-router-dom'
import AdminDashboard from '../../components/HousingAdmin/AdminDashboard'
import AdminLogin from '../../components/HousingAdmin/AdminLogin'
import Marketplace from '../../components/HousingAdmin/Marketplace'
import { createMockAdminService } from '../../components/HousingAdmin/services/mockAdminService'
import { createApiAdminService } from '../../components/HousingAdmin/services/apiAdminService'
import type { HousingAdminIdentity, HousingAdminService } from '../../components/HousingAdmin/services/adminService'
import type { HousingSnapshot } from '../../components/HousingAdmin/types'
import './HousingAdmin.scss'

export default function HousingAdmin() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const apiMode = import.meta.env.VITE_HOUSING_API === 'true'
  const service = useMemo(
    () => apiMode ? createApiAdminService() : createMockAdminService(),
    [apiMode],
  )
  const [signedIn, setSignedIn] = useState(false)
  const [showAdminLogin, setShowAdminLogin] = useState(false)
  const [identity, setIdentity] = useState<HousingAdminIdentity | null>(null)
  const [snapshot, setSnapshot] = useState<HousingSnapshot | null>(null)
  const [loading, setLoading] = useState(false)
  const [loginError, setLoginError] = useState('')
  const inviteToken = searchParams.get('invite')

  const signIn = async (email?: string, password?: string) => {
    setLoading(true)
    setLoginError('')
    try {
      const nextIdentity = await service.signIn(email, password)
      let nextSnapshot: HousingSnapshot
      try {
        nextSnapshot = await service.getSnapshot()
      } catch (error) {
        try {
          await service.signOut()
        } catch (signOutError) {
          const reason = signOutError instanceof Error ? signOutError.message : 'unknown sign-out error'
          throw new Error(`${error instanceof Error ? error.message : 'Admin access was denied.'} Sign-out failed: ${reason}`)
        }
        throw error
      }
      setIdentity(nextIdentity)
      setSnapshot(nextSnapshot)
      setSignedIn(true)
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'The admin could not be signed in.')
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    setLoading(true)
    setLoginError('')
    try {
      await service.signOut()
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Sign out failed.')
    } finally {
      setSignedIn(false)
      setShowAdminLogin(false)
      setIdentity(null)
      setSnapshot(null)
      setSearchParams({}, { replace: true })
      setLoading(false)
    }
  }

  if (inviteToken) {
    return (
      <HousingInviteAcceptance
        token={inviteToken}
        service={service}
        apiMode={apiMode}
        onSnapshot={setSnapshot}
        onReturn={() => setSearchParams({}, { replace: true })}
      />
    )
  }

  return (
    <main className="housing housing-page">
      <AppBar position="static" className="housing-page__header" elevation={0}>
        <Toolbar className="housing-page__toolbar">
          <Button
            startIcon={<ArrowBack />}
            onClick={() => navigate('/')}
            sx={{ color: '#d8d8d8', textTransform: 'none' }}
          >
            Portfolio
          </Button>
          {signedIn && (
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography variant="body2" className="housing-page__admin-label">
                {identity?.name ?? 'Housing Admin'}{apiMode ? '' : ' · demo'}
              </Typography>
              <Button
                startIcon={<Logout />}
                onClick={() => void signOut()}
                disabled={loading}
                sx={{ color: '#d8d8d8', textTransform: 'none' }}
              >
                Sign out
              </Button>
            </Stack>
          )}
          {!signedIn && (
            <Button
              startIcon={showAdminLogin ? <ArrowBack /> : undefined}
              onClick={() => {
                setLoginError('')
                setShowAdminLogin(!showAdminLogin)
              }}
              sx={{ color: '#d8d8d8', textTransform: 'none' }}
            >
              {showAdminLogin ? 'Back to marketplace' : 'Admin sign in'}
            </Button>
          )}
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" className="housing-page__content">
        <header className="housing-page__wordmark">
          <Typography component="h1" className="housing-page__title">
            HOUSING
          </Typography>
          <Typography component="p" className="housing-page__subtitle">
            {signedIn || showAdminLogin ? 'MARKETPLACE ADMINISTRATION' : 'LOCAL SNOW & LANDSCAPING SERVICES'}
          </Typography>
          <Typography component="p" className="housing-page__demo-label">
            Concept demo · fictional data · not affiliated with any real company
          </Typography>
        </header>
        <section className="housing-page__hero" aria-label="Housing marketplace">
          <div className="housing-page__house" aria-hidden="true" />
          <div className="housing-page__caption">
            <Typography component="p" className="housing-page__caption-text">
              Every yard and driveway, in order.
            </Typography>
          </div>
        </section>
        {loginError && (signedIn || !showAdminLogin) && <Alert severity="error" sx={{ mb: 2 }}>{loginError}</Alert>}
        {signedIn && snapshot ? (
          <AdminDashboard
            service={service}
            apiMode={apiMode}
            currentAdminId={identity?.id ?? ''}
            snapshot={snapshot}
            onSnapshot={setSnapshot}
            onOpenInvite={(token) => navigate(`/housing-admin?invite=${encodeURIComponent(token)}`)}
          />
        ) : showAdminLogin ? (
          <AdminLogin
            apiMode={apiMode}
            loading={loading}
            error={loginError}
            onSignIn={(email, password) => void signIn(email, password)}
          />
        ) : (
          <Marketplace service={service} />
        )}
      </Container>
    </main>
  )
}

function HousingInviteAcceptance({
  token,
  service,
  apiMode,
  onSnapshot,
  onReturn,
}: {
  token: string
  service: HousingAdminService
  apiMode: boolean
  onSnapshot: (snapshot: HousingSnapshot) => void
  onReturn: () => void
}) {
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)

  const accept = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const nextSnapshot = await service.acceptInvite(token, name, password)
      if (nextSnapshot) onSnapshot(nextSnapshot)
      setAccepted(true)
    } catch (acceptError) {
      setError(acceptError instanceof Error ? acceptError.message : 'This invitation could not be accepted.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="housing housing-page">
      <AppBar position="static" className="housing-page__header" elevation={0}>
        <Toolbar>
          <Button startIcon={<ArrowBack />} onClick={onReturn} sx={{ color: '#d8d8d8', textTransform: 'none' }}>
            Housing Admin
          </Button>
        </Toolbar>
      </AppBar>
      <Container maxWidth="sm" className="housing-page__invite-content">
        <Paper className="housing-panel housing-invite-acceptance" elevation={0}>
          {accepted ? (
            <Stack spacing={2}>
              <Typography component="h1" variant="h4" fontWeight={700}>Invitation accepted</Typography>
              <Typography>Your fictional provider account is ready. This demo did not create a real account.</Typography>
              <Button variant="contained" onClick={onReturn}>Return to Housing Admin</Button>
            </Stack>
          ) : (
            <Box component="form" onSubmit={accept} className="housing-dialog-form">
              <Typography component="h1" variant="h4" fontWeight={700}>Provider invitation</Typography>
              <Alert severity="info">
                {apiMode
                  ? 'This single-use invitation creates a provider account in MongoDB.'
                  : 'This is a single-use invitation for fictional demo data. It is not real authentication.'}
              </Alert>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField label="Your name" required value={name} onChange={(event) => setName(event.target.value)} />
              {apiMode && (
                <TextField
                  label="Create password"
                  type="password"
                  required
                  inputProps={{ minLength: 12, maxLength: 128, autoComplete: 'new-password' }}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              )}
              <Button type="submit" variant="contained" disabled={busy}>
                {busy ? 'Accepting…' : 'Accept invitation'}
              </Button>
            </Box>
          )}
        </Paper>
      </Container>
    </main>
  )
}
