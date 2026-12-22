import { useEffect, useMemo, useState } from 'react'
import {
  AccountBalance, ArrowBack, Add, Refresh, WarningAmber,
} from '@mui/icons-material'
import {
  Alert, AppBar, Box, Button, Chip, Container, Dialog,
  DialogActions, DialogContent, DialogTitle, Divider, FormControl, IconButton,
  InputLabel, MenuItem, Paper, Select, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Toolbar, Typography,
} from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { createLoan, fetchLoans, performLoanAction } from '../components/loans/api'
import type { CreateLoanPayload, LoanApplication, LoanStatus, LoanUser } from '../components/loans/types'
import './Loans.scss'

const statusColor: Record<LoanStatus, 'default' | 'primary' | 'secondary' | 'info' | 'warning' | 'success' | 'error'> = {
  Draft: 'default', Submitted: 'primary', UnderReview: 'info', PendingApproval: 'warning',
  Approved: 'success', Declined: 'error', Disbursed: 'secondary', Withdrawn: 'default',
}

const money = (minor: number) => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
}).format(minor / 100)

const DEMO_LOAN_USERS: LoanUser[] = [
  { id: '000000000000000000000001', name: 'Avery Applicant', role: 'Applicant' },
  { id: '000000000000000000000002', name: 'Morgan Officer', role: 'LoanOfficer' },
  { id: '000000000000000000000003', name: 'Uma Underwriter', role: 'Underwriter' },
  { id: '000000000000000000000004', name: 'Casey Approver', role: 'Approver' },
  { id: '000000000000000000000005', name: 'Robin Admin', role: 'Admin' },
]

export default function Loans() {
  const navigate = useNavigate()
  const [users] = useState<LoanUser[]>(DEMO_LOAN_USERS)
  const [actor, setActor] = useState<LoanUser | null>(DEMO_LOAN_USERS[0])
  const [applications, setApplications] = useState<LoanApplication[]>([
    { _id: '100000000000000000000001', reference: 'LN-2026-0001', ownerId: '000000000000000000000001', ownerName: 'Avery Applicant', applicantName: 'Avery Applicant', purpose: 'Home renovation', amountMinor: 2500000, termMonths: 36, grossMonthlyIncomeMinor: 800000, monthlyDebtsMinor: 120000, newMonthlyPaymentMinor: 70000, dtiBasisPoints: 2375, riskFlag: false, status: 'Draft', version: 2, createdById: '000000000000000000000001', verifiedById: null, underwroteById: null, audit: [], createdAt: '2026-01-01T12:00:00.000Z' },
    { _id: '100000000000000000000002', reference: 'LN-2026-0002', ownerId: '000000000000000000000001', ownerName: 'Avery Applicant', applicantName: 'Avery Applicant', purpose: 'Small business inventory', amountMinor: 1800000, termMonths: 24, grossMonthlyIncomeMinor: 650000, monthlyDebtsMinor: 90000, newMonthlyPaymentMinor: 90000, dtiBasisPoints: 2769, riskFlag: false, status: 'Submitted', version: 2, createdById: '000000000000000000000001', verifiedById: null, underwroteById: null, audit: [], createdAt: '2026-01-01T12:00:00.000Z' },
    { _id: '100000000000000000000003', reference: 'LN-2026-0003', ownerId: '000000000000000000000001', ownerName: 'Avery Applicant', applicantName: 'Avery Applicant', purpose: 'Vehicle purchase', amountMinor: 3000000, termMonths: 48, grossMonthlyIncomeMinor: 900000, monthlyDebtsMinor: 180000, newMonthlyPaymentMinor: 130000, dtiBasisPoints: 3444, riskFlag: false, status: 'UnderReview', version: 3, createdById: '000000000000000000000001', verifiedById: '000000000000000000000002', underwroteById: null, audit: [], createdAt: '2026-01-01T12:00:00.000Z' },
    { _id: '100000000000000000000004', reference: 'LN-2026-0004', ownerId: '000000000000000000000001', ownerName: 'Avery Applicant', applicantName: 'Avery Applicant', purpose: 'Education financing', amountMinor: 1200000, termMonths: 24, grossMonthlyIncomeMinor: 600000, monthlyDebtsMinor: 70000, newMonthlyPaymentMinor: 45000, dtiBasisPoints: 1917, riskFlag: false, status: 'PendingApproval', version: 4, createdById: '000000000000000000000001', verifiedById: '000000000000000000000002', underwroteById: '000000000000000000000003', audit: [], createdAt: '2026-01-01T12:00:00.000Z' },
    { _id: '100000000000000000000005', reference: 'LN-2026-0005', ownerId: '000000000000000000000001', ownerName: 'Avery Applicant', applicantName: 'Avery Applicant', purpose: 'Medical expenses', amountMinor: 1500000, termMonths: 18, grossMonthlyIncomeMinor: 1000000, monthlyDebtsMinor: 90000, newMonthlyPaymentMinor: 60000, dtiBasisPoints: 1500, riskFlag: false, status: 'Approved', version: 5, createdById: '000000000000000000000001', verifiedById: '000000000000000000000002', underwroteById: '000000000000000000000003', audit: [], createdAt: '2026-01-01T12:00:00.000Z' },
    { _id: '100000000000000000000006', reference: 'LN-2026-0006', ownerId: '000000000000000000000001', ownerName: 'Avery Applicant', applicantName: 'Avery Applicant', purpose: 'Debt consolidation', amountMinor: 2200000, termMonths: 36, grossMonthlyIncomeMinor: 550000, monthlyDebtsMinor: 220000, newMonthlyPaymentMinor: 80000, dtiBasisPoints: 5455, riskFlag: true, status: 'Declined', version: 5, createdById: '000000000000000000000001', verifiedById: '000000000000000000000002', underwroteById: '000000000000000000000003', audit: [], createdAt: '2026-01-01T12:00:00.000Z' },
    { _id: '100000000000000000000007', reference: 'LN-2026-0007', ownerId: '000000000000000000000001', ownerName: 'Avery Applicant', applicantName: 'Avery Applicant', purpose: 'Equipment purchase', amountMinor: 4500000, termMonths: 60, grossMonthlyIncomeMinor: 1500000, monthlyDebtsMinor: 200000, newMonthlyPaymentMinor: 180000, dtiBasisPoints: 2533, riskFlag: false, status: 'Disbursed', version: 6, createdById: '000000000000000000000001', verifiedById: '000000000000000000000002', underwroteById: '000000000000000000000003', audit: [], createdAt: '2026-01-01T12:00:00.000Z' },
  ])
  const [selected, setSelected] = useState<LoanApplication | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [reasonOpen, setReasonOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<{ action: string; label: string } | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    applicantName: 'Avery Applicant', purpose: '', amount: '', termMonths: '36',
    grossIncome: '', monthlyDebts: '0', newPayment: '',
  })

  const loadApplications = async (currentActor: LoanUser) => {
    try {
      const result = await fetchLoans(currentActor)
      setApplications(result)
      setSelected((current) => result.find((item) => item._id === current?._id) || null)
    } catch {
      // Local seeded applications remain usable when the API is unavailable.
    }
  }

  useEffect(() => {
    if (actor) void loadApplications(actor)
  }, [actor])

  const summary = useMemo(() => {
    const open = applications.filter((item) => !['Approved', 'Declined', 'Disbursed', 'Withdrawn'].includes(item.status)).length
    const approval = applications.filter((item) => item.status === 'PendingApproval').length
    const risk = applications.filter((item) => item.riskFlag).length
    const disbursed = applications.filter((item) => item.status === 'Disbursed').length
    return { open, approval, risk, disbursed }
  }, [applications])

  const availableActions = (application: LoanApplication): Array<{ action: string; label: string }> => {
    if (!actor) return []
    if (actor.role === 'Applicant') {
      if (application.ownerId !== actor.id) return []
      const actions: Array<{ action: string; label: string }> = []
      if (application.status === 'Draft') actions.push({ action: 'submit', label: 'Submit application' })
      if (['Draft', 'Submitted'].includes(application.status)) actions.push({ action: 'withdraw', label: 'Withdraw application' })
      return actions
    }
    if (actor.role === 'LoanOfficer') {
      const actions: Array<{ action: string; label: string }> = []
      if (application.status === 'Submitted') actions.push({ action: 'verifyDocuments', label: 'Verify documents' })
      if (['Submitted', 'UnderReview'].includes(application.status)) actions.push({ action: 'return', label: 'Return for correction' })
      if (application.status === 'Approved') actions.push({ action: 'disburse', label: 'Disburse (simulated)' })
      return actions
    }
    if (actor.role === 'Underwriter') {
      const actions: Array<{ action: string; label: string }> = []
      if (['Submitted', 'UnderReview'].includes(application.status)) actions.push({ action: 'return', label: 'Return for correction' })
      if (application.status === 'UnderReview') {
        actions.push({ action: 'recommendApprove', label: 'Recommend approve' })
        actions.push({ action: 'recommendDecline', label: 'Recommend decline' })
      }
      return actions
    }
    if (actor.role === 'Approver' && application.status === 'PendingApproval') {
      const conflict = [application.createdById, application.verifiedById, application.underwroteById].includes(actor.id)
      if (!conflict) return [
        { action: 'approve', label: 'Approve' },
        { action: 'decline', label: 'Decline' },
      ]
    }
    return []
  }

  const runAction = async (application: LoanApplication, action: string, actionReason = '') => {
    if (!actor) return
    setBusy(true)
    setError('')

    const statusMap: Record<string, LoanStatus> = {
      submit: 'Submitted',
      withdraw: 'Withdrawn',
      verifyDocuments: 'UnderReview',
      return: 'Draft',
      recommendApprove: 'PendingApproval',
      recommendDecline: 'PendingApproval',
      approve: 'Approved',
      decline: 'Declined',
      disburse: 'Disbursed',
    }

    const nextStatus = statusMap[action]
    if (nextStatus) {
      setApplications((current) => current.map((item) => item._id === application._id ? {
        ...item,
        status: nextStatus,
        version: item.version + 1,
        verifiedById: action === 'verifyDocuments' ? actor.id : item.verifiedById,
        underwroteById: action === 'recommendApprove' || action === 'recommendDecline' ? actor.id : item.underwroteById,
        audit: [...item.audit, {
          actorId: actor.id,
          actorName: actor.name,
          role: actor.role,
          action,
          from: item.status,
          to: nextStatus,
          reason: actionReason,
          at: new Date().toISOString(),
        }],
      } : item))
      setSelected(null)
    }

    try {
      await performLoanAction(actor, application._id, action, application.version, actionReason)
    } catch {
      setError('The demo action is saved locally; the loan API is currently unavailable.')
    } finally {
      setBusy(false)
    }
  }

  const handleAction = (application: LoanApplication, item: { action: string; label: string }) => {
    if (item.action === 'return' || item.action === 'decline') {
      setPendingAction(item)
      setReason('')
      setReasonOpen(true)
      return
    }
    void runAction(application, item.action)
  }

  const submitReason = () => {
    if (!selected || !pendingAction) return
    if (!reason.trim()) {
      setError('A reason is required')
      return
    }
    setReasonOpen(false)
    void runAction(selected, pendingAction.action, reason.trim())
  }

  const submitCreate = async () => {
    if (!actor) return
    const amount = Number(form.amount)
    const term = Number(form.termMonths)
    const gross = Number(form.grossIncome)
    const debts = Number(form.monthlyDebts)
    const payment = Number(form.newPayment)

    if (!form.applicantName.trim() || !form.purpose.trim() || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(gross) || gross <= 0 || !Number.isFinite(payment) || payment < 0) {
      setError('Complete the required fields with valid positive amounts')
      return
    }

    const payload: CreateLoanPayload = {
      applicantName: form.applicantName.trim(),
      purpose: form.purpose.trim(),
      amountMinor: Math.round(amount * 100),
      termMonths: Math.round(term),
      grossMonthlyIncomeMinor: Math.round(gross * 100),
      monthlyDebtsMinor: Math.round(debts * 100),
      newMonthlyPaymentMinor: Math.round(payment * 100),
    }

    setBusy(true)
    setError('')

    const dtiBasisPoints = Math.round(((payload.monthlyDebtsMinor + payload.newMonthlyPaymentMinor) * 10000) / payload.grossMonthlyIncomeMinor)
    const now = new Date()
    const localApplication: LoanApplication = {
      _id: `2000000000000000000000${applications.length + 1}`,
      reference: `LN-DEMO-${String(applications.length + 1).padStart(4, '0')}`,
      ownerId: actor.id,
      ownerName: actor.name,
      applicantName: payload.applicantName,
      purpose: payload.purpose,
      amountMinor: payload.amountMinor,
      termMonths: payload.termMonths,
      grossMonthlyIncomeMinor: payload.grossMonthlyIncomeMinor,
      monthlyDebtsMinor: payload.monthlyDebtsMinor,
      newMonthlyPaymentMinor: payload.newMonthlyPaymentMinor,
      dtiBasisPoints,
      riskFlag: dtiBasisPoints > 4000,
      status: 'Draft',
      version: 1,
      createdById: actor.id,
      verifiedById: null,
      underwroteById: null,
      audit: [{ actorId: actor.id, actorName: actor.name, role: actor.role, action: 'create', from: 'Draft', to: 'Draft', reason: '', at: now.toISOString() }],
      createdAt: now.toISOString(),
    }
    setApplications((current) => [localApplication, ...current])
    setCreateOpen(false)
    setForm({ applicantName: actor.name, purpose: '', amount: '', termMonths: '36', grossIncome: '', monthlyDebts: '0', newPayment: '' })

    try {
      await createLoan(actor, payload)
    } catch {
      setError('The application is saved locally; the loan API is currently unavailable.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box className="loans-page">
      <AppBar position="sticky" className="loans-navbar" elevation={0}>
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <IconButton aria-label="Back to home" onClick={() => navigate('/')}><ArrowBack /></IconButton>
            <AccountBalance />
            <Typography variant="h6" fontWeight={700}>Loan Origination</Typography>
          </Stack>
          <Button variant="outlined" onClick={() => navigate('/')}>Back to Home</Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" className="loans-content">
        {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', md: 'center' }} spacing={2} mb={3}>
          <Box>
            <Typography variant="h4" fontWeight={800}>Loan Origination &amp; Approval</Typography>
            <Typography className="loans-subtitle">Demo workflow with server-enforced roles and maker-checker separation</Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <FormControl size="small" sx={{ minWidth: 210 }}>
              <InputLabel sx={{ color: '#b8c4d6', '&.Mui-focused': { color: '#90caf9' } }}>Demo role</InputLabel>
              <Select
                label="Demo role"
                value={actor?.id || ''}
                onChange={(event) => setActor(users.find((user) => user.id === event.target.value) || null)}
                sx={{
                  color: '#fff',
                  bgcolor: '#171717',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#4a5568' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#90caf9' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#90caf9' },
                  '& .MuiSvgIcon-root': { color: '#90caf9' },
                }}
                MenuProps={{
                  PaperProps: {
                    sx: { bgcolor: '#171717', color: '#fff', border: '1px solid #4a5568' },
                  },
                }}
              >
                {users.map((user) => (
                  <MenuItem
                    key={user.id}
                    value={user.id}
                    sx={{ color: '#fff', '&.Mui-selected': { bgcolor: '#23324a', color: '#90caf9' }, '&:hover': { bgcolor: '#26384f' } }}
                  >
                    {user.role} — {user.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <IconButton aria-label="Refresh applications" onClick={() => actor && void loadApplications(actor)}><Refresh /></IconButton>
            {actor?.role === 'Applicant' && <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>New application</Button>}
          </Stack>
        </Stack>

        <Box className="loans-summary">
          <Paper><Typography variant="caption">OPEN</Typography><Typography variant="h5">{summary.open}</Typography></Paper>
          <Paper><Typography variant="caption">PENDING APPROVAL</Typography><Typography variant="h5">{summary.approval}</Typography></Paper>
          <Paper><Typography variant="caption">RISK FLAGS</Typography><Typography variant="h5" className="risk-value">{summary.risk}</Typography></Paper>
          <Paper><Typography variant="caption">DISBURSED</Typography><Typography variant="h5">{summary.disbursed}</Typography></Paper>
        </Box>

        {applications.length === 0 ? (
          <Stack alignItems="center" py={8}>
            <Typography variant="body1" color="text.secondary">No applications found.</Typography>
          </Stack>
        ) : (
          <TableContainer component={Paper} className="loans-table">
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Reference</TableCell><TableCell>Applicant</TableCell><TableCell>Purpose</TableCell>
                  <TableCell>Amount</TableCell><TableCell>DTI</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {applications.map((application) => (
                  <TableRow key={application._id} hover>
                    <TableCell><Button variant="text" onClick={() => setSelected(application)}>{application.reference}</Button></TableCell>
                    <TableCell>{application.applicantName}</TableCell>
                    <TableCell>{application.purpose}</TableCell>
                    <TableCell>{money(application.amountMinor)}</TableCell>
                    <TableCell>
                      <Stack direction="row" alignItems="center" spacing={0.5}>
                        <span>{(application.dtiBasisPoints / 100).toFixed(1)}%</span>
                        {application.riskFlag && <WarningAmber fontSize="small" color="warning" />}
                      </Stack>
                    </TableCell>
                    <TableCell><Chip label={application.status} size="small" color={statusColor[application.status]} /></TableCell>
                    <TableCell align="right">
                      <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
                        {availableActions(application).map((item) => (
                          <Button key={item.action} size="small" disabled={busy} onClick={() => handleAction(application, item)}>{item.label}</Button>
                        ))}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
                {applications.length === 0 && <TableRow><TableCell colSpan={7} align="center">No applications visible to this role.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Container>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New loan application</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField label="Applicant name" value={form.applicantName} onChange={(event) => setForm({ ...form, applicantName: event.target.value })} />
            <TextField label="Loan purpose" value={form.purpose} onChange={(event) => setForm({ ...form, purpose: event.target.value })} />
            <TextField label="Requested amount (USD)" type="number" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
            <TextField label="Term (months)" type="number" value={form.termMonths} onChange={(event) => setForm({ ...form, termMonths: event.target.value })} />
            <TextField label="Gross monthly income (USD)" type="number" value={form.grossIncome} onChange={(event) => setForm({ ...form, grossIncome: event.target.value })} />
            <TextField label="Monthly debts (USD)" type="number" value={form.monthlyDebts} onChange={(event) => setForm({ ...form, monthlyDebts: event.target.value })} />
            <TextField label="New monthly payment (USD)" type="number" value={form.newPayment} onChange={(event) => setForm({ ...form, newPayment: event.target.value })} />
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setCreateOpen(false)}>Cancel</Button><Button variant="contained" disabled={busy} onClick={() => void submitCreate()}>Create Draft</Button></DialogActions>
      </Dialog>

      <Dialog open={reasonOpen} onClose={() => setReasonOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{pendingAction?.label}</DialogTitle>
        <DialogContent><TextField autoFocus multiline minRows={3} fullWidth label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} sx={{ mt: 1 }} /></DialogContent>
        <DialogActions><Button onClick={() => setReasonOpen(false)}>Cancel</Button><Button variant="contained" onClick={submitReason}>Confirm</Button></DialogActions>
      </Dialog>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} maxWidth="md" fullWidth>
        {selected && (
          <>
            <DialogTitle>{selected.reference} — {selected.status}</DialogTitle>
            <DialogContent>
              <Stack spacing={2}>
                <Box className="loan-detail-grid">
                  <Paper><Typography variant="caption">AMOUNT</Typography><Typography>{money(selected.amountMinor)}</Typography></Paper>
                  <Paper><Typography variant="caption">TERM</Typography><Typography>{selected.termMonths} months</Typography></Paper>
                  <Paper><Typography variant="caption">DTI</Typography><Typography>{(selected.dtiBasisPoints / 100).toFixed(1)}%</Typography></Paper>
                </Box>
                {selected.riskFlag && <Alert severity="warning">Debt-to-income exceeds the 40% demo risk threshold. This is a flag, not an automatic decline.</Alert>}
                <Divider />
                <Typography variant="h6">Audit history</Typography>
                <Stack spacing={1}>
                  {[...selected.audit].reverse().map((entry, index) => (
                    <Paper key={`${entry.at}-${index}`} className="loan-audit-entry">
                      <Typography fontWeight={700}>{entry.action} — {entry.actorName} ({entry.role})</Typography>
                      <Typography variant="body2">{entry.from} → {entry.to} • {new Date(entry.at).toISOString()}</Typography>
                      {entry.reason && <Typography variant="body2">Reason: {entry.reason}</Typography>}
                    </Paper>
                  ))}
                </Stack>
              </Stack>
            </DialogContent>
            <DialogActions>
              {availableActions(selected).map((item) => <Button key={item.action} disabled={busy} onClick={() => handleAction(selected, item)}>{item.label}</Button>)}
              <Button onClick={() => setSelected(null)}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  )
}
