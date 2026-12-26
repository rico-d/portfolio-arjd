import { useEffect, useMemo, useState } from 'react'
import {
  AccountBalance, ArrowBack, Add, Download, ListAlt, MoreVert, Refresh, RestartAlt,
  Settings as SettingsIcon, UploadFile, WarningAmber,
} from '@mui/icons-material'
import {
  Alert, AppBar, Box, Button, ButtonBase, Checkbox, Chip, Container, Dialog,
  DialogActions, DialogContent, DialogTitle, Divider, FormControl, IconButton,
  FormControlLabel, FormGroup, InputLabel, Menu, MenuItem, Paper, Select, Slider, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Toolbar, Typography,
} from '@mui/material'
import { useNavigate } from 'react-router-dom'
import {
  createLoan, deleteLoan, fetchLoanConfig, fetchLoanDashboard, fetchLoans,
  fetchLoanSettings, fetchLoanUsers,
  performLoanAction, updateLoan, updateLoanCompleteness, updateLoanFinancials, uploadLoanDocument,
  addLoanNote, resetLoanDemo, updateLoanSettings,
} from '../../components/Loans/api'
import { calculateMonthlyPaymentMinor } from '../../components/Loans/payment'
import type {
  CreateLoanPayload,
  LoanApplication,
  LoanAudit,
  LoanCompletenessChecklistItem,
  LoanConfig,
  LoanDashboard,
  LoanStatus,
  LoanUser,
  LoanSettingsPayload,
} from '../../components/Loans/types'
import './Loans.scss'

const statusColor: Record<LoanStatus, 'default' | 'primary' | 'secondary' | 'info' | 'warning' | 'success' | 'error'> = {
  Draft: 'default', Submitted: 'primary', UnderReview: 'info', PendingApproval: 'warning',
  InfoRequested: 'warning', Approved: 'success', Declined: 'error',
  Disbursed: 'secondary', Withdrawn: 'default',
}

const statusLabel: Record<LoanStatus, string> = {
  Draft: 'Draft', Submitted: 'Submitted', UnderReview: 'Under review',
  InfoRequested: 'Information requested', PendingApproval: 'Pending approval',
  Approved: 'Approved', Declined: 'Declined',
  Disbursed: 'Disbursed', Withdrawn: 'Withdrawn',
}

const statusOrder: LoanStatus[] = [
  'Draft', 'Submitted', 'UnderReview', 'InfoRequested', 'PendingApproval',
  'Approved', 'Declined', 'Disbursed', 'Withdrawn',
]

type LoanActionOption = {
  action: string
  label: string
  disabled?: boolean
  details?: { conditionId?: string }
}

function LoanActionsDropdown({
  actions,
  busy,
  onAction,
}: {
  actions: LoanActionOption[]
  busy: boolean
  onAction: (item: LoanActionOption) => void
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)

  return (
    <>
      <Button
        size="small"
        endIcon={<MoreVert />}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchorEl)}
        disabled={busy || actions.length === 0}
        onClick={(event) => setAnchorEl(event.currentTarget)}
      >
        Actions
      </Button>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        slotProps={{ paper: { className: 'loans-menu-paper' } }}
      >
        {actions.map((item) => (
          <MenuItem
            key={item.action}
            disabled={busy || item.disabled}
            onClick={() => {
              setAnchorEl(null)
              onAction(item)
            }}
          >
            {item.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

const currencyCodes = ['USD', 'EUR', 'PHP'] as const
type LoanCurrency = typeof currencyCodes[number]
type ExchangeRates = Partial<Record<LoanCurrency, number>> & { USD: number }

const loanPurposeOptions = [
  'Home improvement',
  'Debt consolidation',
  'Vehicle purchase',
  'Education',
  'Medical expenses',
  'Small business',
  'Emergency expenses',
  'Travel',
  'Others',
]

function formatMoney(minor: number, currency: LoanCurrency, rate: number): string {
  const convertedMinor = Math.round(minor * rate)
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(convertedMinor / 100)
}

function displayAmount(minor: number, rate: number): number {
  return Math.round(minor * rate) / 100
}

function parseMoneyInput(value: string): number {
  const normalized = value.replace(/,/g, '').trim()
  if (!normalized) return NaN
  const amount = Number(normalized)
  return Number.isFinite(amount) ? amount : NaN
}

function formatGroupedAmount(value: string): string {
  const normalized = value.replace(/,/g, '').replace(/[^\d.]/g, '')
  const decimalIndex = normalized.indexOf('.')
  const whole = (decimalIndex < 0 ? normalized : normalized.slice(0, decimalIndex))
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  if (decimalIndex < 0) return whole
  const decimals = normalized.slice(decimalIndex + 1).replace(/\./g, '').slice(0, 2)
  return `${whole}.${decimals}`
}

const nextStep = (status: LoanStatus): string => {
  const steps: Record<LoanStatus, string> = {
    Draft: 'Complete the application and submit it when ready.',
    Submitted: 'A loan officer will review the application and documents.',
    UnderReview: 'The application is waiting for underwriting.',
    InfoRequested: 'Reply to the request, then resubmit the application.',
    PendingApproval: 'The application is waiting for an approver.',
    Approved: 'Your application was approved. A loan officer can complete disbursement.',
    Declined: 'Your application was declined. Review the reason in the history.',
    Disbursed: 'The loan has been disbursed.',
    Withdrawn: 'This application was withdrawn.',
  }
  return steps[status]
}

const ageInStatus = (statusEnteredAt: string): string => {
  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - Date.parse(statusEnteredAt)) / 60000))
  if (elapsedMinutes < 60) return `${elapsedMinutes}m`
  if (elapsedMinutes < 1440) return `${Math.floor(elapsedMinutes / 60)}h`
  return `${Math.floor(elapsedMinutes / 1440)}d`
}

const formatMinutes = (minutes: number): string => {
  if (minutes < 60) return `${minutes}m`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`
  return `${Math.floor(minutes / 1440)}d`
}

const escapeCsvCell = (value: unknown): string => {
  let text = String(value ?? '')
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

type SettingsForm = {
  annualRateBasisPoints: string
  dtiThresholdBasisPoints: string
  amountMinorMin: string
  amountMinorMax: string
  totalAvailableFundsMinor: string
  termMonthsMin: string
  termMonthsMax: string
  approvalLimits: Record<string, string>
}

const settingsFormFromConfig = (config: {
  annualRateBasisPoints: number
  dtiThresholdBasisPoints: number
  amountMinorMin: number
  amountMinorMax: number
  totalAvailableFundsMinor: number
  termMonthsMin: number
  termMonthsMax: number
  approvalLimits: Record<string, number>
  version?: number
}): SettingsForm => ({
  annualRateBasisPoints: String(config.annualRateBasisPoints),
  dtiThresholdBasisPoints: String(config.dtiThresholdBasisPoints),
  amountMinorMin: String(config.amountMinorMin),
  amountMinorMax: String(config.amountMinorMax),
  totalAvailableFundsMinor: String(config.totalAvailableFundsMinor),
  termMonthsMin: String(config.termMonthsMin),
  termMonthsMax: String(config.termMonthsMax),
  approvalLimits: Object.fromEntries(
    Object.entries(config.approvalLimits).map(([id, limit]) => [id, String(limit)])
  ),
})

const DEMO_LOAN_USERS: LoanUser[] = [
  { id: '000000000000000000000001', name: 'Avery Applicant', role: 'Applicant' },
  { id: '000000000000000000000002', name: 'Morgan Officer', role: 'LoanOfficer' },
  { id: '000000000000000000000003', name: 'Uma Underwriter', role: 'Underwriter' },
  { id: '000000000000000000000004', name: 'Casey Approver', role: 'Approver', approvalLimitMinor: 2000000 },
  { id: '000000000000000000000005', name: 'Jordan Approver', role: 'Approver', approvalLimitMinor: 5000000 },
  { id: '000000000000000000000006', name: 'Robin Admin', role: 'Admin' },
]

export default function Loans() {
  const navigate = useNavigate()
  const [users, setUsers] = useState<LoanUser[]>(DEMO_LOAN_USERS)
  const [actor, setActor] = useState<LoanUser | null>(DEMO_LOAN_USERS[0])
  const [currency, setCurrency] = useState<LoanCurrency>('USD')
  const [exchangeRates, setExchangeRates] = useState<ExchangeRates>({ USD: 1 })
  const [exchangeRateDate, setExchangeRateDate] = useState('')
  const [exchangeRateError, setExchangeRateError] = useState('')
  const [applications, setApplications] = useState<LoanApplication[]>([])
  const [selected, setSelected] = useState<LoanApplication | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingApplication, setEditingApplication] = useState<LoanApplication | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmAction, setConfirmAction] = useState<{ application: LoanApplication; kind: 'withdraw' | 'delete' } | null>(null)
  const [reasonOpen, setReasonOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<{
    application: LoanApplication
    action: string
    label: string
    requiresConditions?: boolean
    details?: { conditionId?: string }
  } | null>(null)
  const [reason, setReason] = useState('')
  const [conditions, setConditions] = useState('')
  const [infoReply, setInfoReply] = useState('')
  const [noteText, setNoteText] = useState('')
  const [queueStatus, setQueueStatus] = useState('All')
  const [queueSearch, setQueueSearch] = useState('')
  const [queueSort, setQueueSort] = useState('age-desc')
  const [dashboardStatusFilter, setDashboardStatusFilter] = useState<'All' | LoanStatus>('All')
  const [dashboard, setDashboard] = useState<LoanDashboard | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsVersion, setSettingsVersion] = useState(1)
  const [settingsAudit, setSettingsAudit] = useState<LoanAudit[]>([])
  const [auditOpen, setAuditOpen] = useState(false)
  const [auditAction, setAuditAction] = useState('All')
  const [auditActor, setAuditActor] = useState('All')
  const [auditSearch, setAuditSearch] = useState('')
  const [resetOpen, setResetOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [monthlyDebtsInput, setMonthlyDebtsInput] = useState('')
  const [form, setForm] = useState({
    applicantName: 'Avery Applicant', purpose: '', otherPurpose: '', amount: '', termMonths: '36',
    grossIncome: '',
  })
  const [config, setConfig] = useState<LoanConfig>({
    annualRateBasisPoints: 100,
    dtiThresholdBasisPoints: 4000,
    amountMinorMin: 1,
    amountMinorMax: 1000000000,
    totalAvailableFundsMinor: 100000000,
    termMonthsMin: 1,
    termMonthsMax: 360,
    approvalLimits: {
      '000000000000000000000004': 2000000,
      '000000000000000000000005': 5000000,
    },
    version: 1,
  })
  const [settingsForm, setSettingsForm] = useState<SettingsForm>(() => settingsFormFromConfig(config))
  const exchangeRate = exchangeRates[currency] || 1
  const money = (minor: number) => formatMoney(minor, currency, exchangeRate)
  const toUsdMinor = (amount: number) => Math.round((amount * 100) / exchangeRate)
  const usdMinorToDisplay = (minor: number) => displayAmount(minor, exchangeRate)

  const changeCurrency = (nextCurrency: LoanCurrency) => {
    const nextRate = exchangeRates[nextCurrency]
    if (!nextRate) return
    const convertInput = (value: string) => {
      const amount = parseMoneyInput(value)
      if (!Number.isFinite(amount)) return value
      const usdMinor = Math.round((amount * 100) / exchangeRate)
      return displayAmount(usdMinor, nextRate).toFixed(2)
    }

    setForm((current) => ({
      ...current,
      amount: convertInput(current.amount),
      grossIncome: convertInput(current.grossIncome),
    }))
    setMonthlyDebtsInput(convertInput)
    setCurrency(nextCurrency)
  }

  const loadApplications = async (currentActor: LoanUser) => {
    try {
      const result = await fetchLoans(currentActor)
      setApplications(result)
      setSelected((current) => result.find((item) => item._id === current?._id) || null)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load loan applications')
    }

  }

  const loadDashboard = async (currentActor: LoanUser) => {
    try {
      setDashboard(await fetchLoanDashboard(currentActor))
    } catch (dashboardError) {
      setError(dashboardError instanceof Error ? dashboardError.message : 'Unable to load the loan dashboard')
    }
  }

  useEffect(() => {
    if (actor) void loadApplications(actor)
  }, [actor])

  useEffect(() => {
    fetchLoanUsers()
      .then((serverUsers) => {
        setUsers(serverUsers)
        setActor((current) => serverUsers.find((user) => user.id === current?.id) || serverUsers[0] || null)
      })
      .catch((usersError) => {
        setError(usersError instanceof Error ? usersError.message : 'Unable to load demo loan users')
      })
  }, [])

  useEffect(() => {
    fetchLoanConfig()
      .then((loadedConfig) => {
        setConfig(loadedConfig)
        setSettingsForm(settingsFormFromConfig(loadedConfig))
        setSettingsVersion(loadedConfig.version)
      })
      .catch((configError) => {
        setError(configError instanceof Error ? configError.message : 'Unable to load loan settings')
      })
  }, [])

  useEffect(() => {
    let active = true
    fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR,PHP')
      .then(async (response) => {
        if (!response.ok) throw new Error(`Exchange-rate service returned ${response.status}`)
        const payload: unknown = await response.json()
        if (typeof payload !== 'object' || payload === null) throw new Error('Exchange-rate response was invalid')
        const data = payload as Record<string, unknown>
        const rates = data.rates
        if (data.base !== 'USD' || typeof data.date !== 'string' || typeof rates !== 'object' || rates === null) {
          throw new Error('Exchange-rate response was incomplete')
        }
        const rateValues = rates as Record<string, unknown>
        const eur = rateValues.EUR
        const php = rateValues.PHP
        if (typeof eur !== 'number' || !Number.isFinite(eur) || eur <= 0
          || typeof php !== 'number' || !Number.isFinite(php) || php <= 0) {
          throw new Error('Exchange-rate response did not include valid EUR and PHP rates')
        }
        return { date: data.date, rates: { USD: 1, EUR: eur, PHP: php } as ExchangeRates }
      })
      .then((result) => {
        if (!active) return
        setExchangeRates(result.rates)
        setExchangeRateDate(result.date)
        setExchangeRateError('')
      })
      .catch((rateError: unknown) => {
        if (active) setExchangeRateError(rateError instanceof Error ? rateError.message : 'Unable to load live exchange rates')
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (actor?.role === 'Admin') {
      void loadDashboard(actor)
      fetchLoanSettings(actor)
        .then((response) => {
          setSettingsVersion(response.version)
          setSettingsAudit(response.audit)
          setUsers(response.users)
          setActor((current) => {
            const updated = response.users.find((user) => user.id === current?.id)
            if (!updated || updated.approvalLimitMinor === current?.approvalLimitMinor) return current
            return updated
          })
        })
        .catch((settingsError) => {
          setError(settingsError instanceof Error ? settingsError.message : 'Unable to load loan settings')
        })
    }
  }, [actor])

  const paymentEstimate = useMemo(() => {
    const amountMinor = Math.round((parseMoneyInput(form.amount) * 100) / exchangeRate)
    const termMonths = Number(form.termMonths)
    return calculateMonthlyPaymentMinor(amountMinor, termMonths, config.annualRateBasisPoints)
  }, [form.amount, form.termMonths, config.annualRateBasisPoints, exchangeRate])
  const minAmountValue = usdMinorToDisplay(config.amountMinorMin)
  const maxAmountValue = usdMinorToDisplay(config.amountMinorMax)
  const parsedAmountValue = parseMoneyInput(form.amount)
  const amountSliderValue = Number.isFinite(parsedAmountValue)
    ? Math.max(minAmountValue, Math.min(maxAmountValue, parsedAmountValue))
    : minAmountValue

  const summary = useMemo(() => {
    const open = applications.filter((item) => !['Approved', 'Declined', 'Disbursed', 'Withdrawn'].includes(item.status)).length
    const approval = applications.filter((item) => item.status === 'PendingApproval').length
    const risk = applications.filter((item) => item.riskFlag).length
    const disbursed = applications.filter((item) => item.status === 'Disbursed').length
    return { open, approval, risk, disbursed }
  }, [applications])

  const fundingProjection = useMemo(() => {
    const committedFundsMinor = applications
      .filter((application) => ['Approved', 'Disbursed'].includes(application.status))
      .reduce((total, application) => total + application.amountMinor, 0)
    const projectedInterest = applications
      .filter((application) => !['Declined', 'Withdrawn'].includes(application.status))
      .reduce((total, application) => {
        const repaymentMinor = application.newMonthlyPaymentMinor * application.termMonths
        return total + (Number.isSafeInteger(repaymentMinor)
          ? Math.max(0, repaymentMinor - application.amountMinor)
          : 0)
      }, 0)
    return {
      committedFundsMinor,
      remainingFundsMinor: config.totalAvailableFundsMinor - committedFundsMinor,
      projectedInterestMinor: projectedInterest,
    }
  }, [applications, config.totalAvailableFundsMinor])

  const displayedApplications = useMemo(() => {
    let visible = applications
    if (actor?.role === 'Admin' && dashboardStatusFilter !== 'All') {
      visible = visible.filter((item) => item.status === dashboardStatusFilter)
    }
    if (actor?.role === 'LoanOfficer') {
      if (queueStatus !== 'All') visible = visible.filter((item) => item.status === queueStatus)
      const search = queueSearch.trim().toLowerCase()
      if (search) {
        visible = visible.filter((item) => [
          item.reference,
          item.applicantName,
          item.purpose,
          item.ownerName,
        ].some((value) => value.toLowerCase().includes(search)))
      }
      visible = [...visible].sort((left, right) => {
        if (queueSort === 'age-asc') {
          return Date.parse(left.statusEnteredAt) - Date.parse(right.statusEnteredAt)
        }
        if (queueSort === 'age-desc') {
          return Date.parse(right.statusEnteredAt) - Date.parse(left.statusEnteredAt)
        }
        if (queueSort === 'reference') return left.reference.localeCompare(right.reference)
        return right.createdAt.localeCompare(left.createdAt)
      })
    }
    return visible
  }, [applications, actor?.role, dashboardStatusFilter, queueStatus, queueSearch, queueSort])

  const displayedApplicationGroups = useMemo(
    () => statusOrder
      .map((status) => ({
        status,
        applications: displayedApplications.filter((application) => application.status === status),
      }))
      .filter((group) => group.applications.length > 0),
    [displayedApplications],
  )

  const auditEntries = useMemo<LoanAudit[]>(() => [
    ...applications.flatMap((application) => application.audit),
    ...settingsAudit,
  ], [applications, settingsAudit])

  const filteredAuditEntries = useMemo(() => {
    const search = auditSearch.trim().toLowerCase()
    return auditEntries.filter((entry) => {
      if (auditAction !== 'All' && entry.action !== auditAction) return false
      if (auditActor !== 'All' && entry.actorName !== auditActor) return false
      if (search && ![
        entry.actorName,
        entry.role,
        entry.action,
        entry.from,
        entry.to,
        entry.reason,
      ].some((value) => value.toLowerCase().includes(search))) return false
      return true
    })
  }, [auditEntries, auditAction, auditActor, auditSearch])

  const availableActions = (application: LoanApplication): Array<{
    action: string
    label: string
    disabled?: boolean
    details?: { conditionId?: string }
  }> => {
    if (!actor) return []
    if (actor.role === 'Applicant') {
      if (application.ownerId !== actor.id) return []
      const actions: Array<{ action: string; label: string }> = []
      if (application.status === 'Draft') {
        actions.push({ action: 'edit', label: 'Edit draft' })
        actions.push({ action: 'delete', label: 'Delete draft' })
        actions.push({ action: 'submit', label: 'Submit application' })
      }
      if (['Draft', 'Submitted'].includes(application.status)) actions.push({ action: 'withdraw', label: 'Withdraw application' })
      if (application.status === 'InfoRequested') {
        actions.push({ action: 'replyInfo', label: 'Save reply' })
        actions.push({ action: 'resubmit', label: 'Resubmit application' })
      }
      return actions
    }
    if (actor.role === 'LoanOfficer') {
      const actions: Array<{ action: string; label: string; disabled?: boolean }> = []
      if (['Submitted', 'UnderReview'].includes(application.status)) {
        if (!application.claimedById) actions.push({ action: 'claim', label: 'Claim' })
        if (application.claimedById === actor.id) actions.push({ action: 'release', label: 'Release' })
        actions.push({ action: 'requestInfo', label: 'Request information' })
      }
      if (application.status === 'Submitted') {
        const complete = application.completenessChecklist.every((item) => !item.required || item.complete)
        actions.push({
          action: 'verifyDocuments',
          label: 'Send to underwriting',
          disabled: !complete || !application.monthlyDebtsEnteredById,
        })
      }
      if (['Submitted', 'UnderReview'].includes(application.status)) actions.push({ action: 'return', label: 'Return for correction' })
      if (application.status === 'Approved') actions.push({ action: 'disburse', label: 'Disburse (simulated)' })
      return actions
    }
    if (actor.role === 'Underwriter') {
      const actions: Array<{ action: string; label: string }> = []
      if (application.status === 'UnderReview') {
        actions.push({ action: 'recommendApprove', label: 'Recommend approve' })
        actions.push({ action: 'recommendDecline', label: 'Recommend decline' })
        actions.push({ action: 'recommendApproveWithConditions', label: 'Recommend approve with conditions' })
        actions.push({ action: 'sendBackToOfficer', label: 'Send back to Loan Officer' })
      }
      return actions
    }
    if (actor.role === 'Approver') {
      if (application.status === 'PendingApproval') {
        const conflict = [application.createdById, application.verifiedById, application.underwroteById].includes(actor.id)
        const actions: Array<{ action: string; label: string; disabled?: boolean }> = [
          { action: 'sendBackToUnderwriter', label: 'Send back to Underwriter' },
        ]
        if (!conflict) {
          const limitMinor = actor.approvalLimitMinor
          const requiresSecondApproval = typeof limitMinor === 'number'
            && Number.isSafeInteger(limitMinor)
            && application.amountMinor > limitMinor
            && application.approvalRecords.length === 0
          actions.push(
            { action: 'approve', label: requiresSecondApproval ? 'Approve (request second approver)' : 'Approve' },
            { action: 'decline', label: 'Decline' },
          )
        }
        return actions
      }
      if (application.status === 'Approved') {
        return application.approvalConditions
          .filter((condition) => !condition.cleared)
          .map((condition) => ({
            action: 'clearCondition',
            label: `Clear condition: ${condition.text}`,
            details: { conditionId: condition.id },
          }))
      }
    }
    return []
  }

  const runAction = async (
    application: LoanApplication,
    action: string,
    actionReason = '',
    details: { conditions?: string[]; conditionId?: string } = {},
  ) => {
    if (!actor) return
    setBusy(true)
    setError('')

    try {
      const updated = await performLoanAction(actor, application._id, action, application.version, actionReason, details)
      setApplications((current) => current.map((item) => item._id === updated._id ? updated : item))
      setSelected((current) => current?._id === updated._id ? updated : current)
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Unable to perform the loan action')
    } finally {
      setBusy(false)
    }
  }

  const handleAction = (
    application: LoanApplication,
    item: { action: string; label: string; details?: { conditionId?: string } },
  ) => {
    if (item.action === 'edit') {
      setEditingApplication(application)
      const standardPurpose = loanPurposeOptions.includes(application.purpose)
      setForm({
        applicantName: application.applicantName,
        purpose: standardPurpose ? application.purpose : 'Other',
        otherPurpose: standardPurpose ? '' : application.purpose,
        amount: usdMinorToDisplay(application.amountMinor).toFixed(2),
        termMonths: String(application.termMonths),
        grossIncome: usdMinorToDisplay(application.grossMonthlyIncomeMinor).toFixed(2),
      })
      setEditOpen(true)
      return
    }
    if (item.action === 'delete' || item.action === 'withdraw') {
      setConfirmAction({
        application,
        kind: item.action === 'delete' ? 'delete' : 'withdraw',
      })
      setConfirmOpen(true)
      return
    }
    if (item.action === 'replyInfo') {
      setPendingAction({ application, ...item })
      setInfoReply(application.infoRequest?.reply || '')
      setReasonOpen(true)
      return
    }
    if (
      item.action === 'return'
      || item.action === 'decline'
      || item.action === 'requestInfo'
      || item.action === 'recommendApprove'
      || item.action === 'recommendDecline'
      || item.action === 'recommendApproveWithConditions'
      || item.action === 'sendBackToOfficer'
      || item.action === 'sendBackToUnderwriter'
      || (item.action === 'approve' && application.underwriting?.recommendation === 'Decline')
    ) {
      setPendingAction({
        application,
        ...item,
        requiresConditions: item.action === 'recommendApproveWithConditions',
      })
      setReason('')
      setConditions('')
      setReasonOpen(true)
      return
    }
    void runAction(application, item.action, '', item.details)
  }

  const submitConfirm = async () => {
    if (!confirmAction || !actor) return
    setConfirmOpen(false)

    if (confirmAction.kind === 'delete') {
      setBusy(true)
      setError('')
      try {
        await deleteLoan(actor, confirmAction.application._id, confirmAction.application.version)
        setApplications((current) => current.filter((item) => item._id !== confirmAction.application._id))
        setSelected((current) => current?._id === confirmAction.application._id ? null : current)
      } catch (deleteError) {
        setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete the loan application')
      } finally {
        setBusy(false)
      }
      return
    }

    await runAction(confirmAction.application, 'withdraw')
  }

  const submitReason = () => {
    if (!pendingAction) return
    if (pendingAction.action === 'replyInfo') {
      if (!infoReply.trim()) {
        setError('A reply is required')
        return
      }
      setReasonOpen(false)
      void runAction(pendingAction.application, pendingAction.action, infoReply.trim())
      return
    }
    if (!reason.trim()) {
      setError('A reason is required')
      return
    }
    const conditionList = conditions
      .split('\n')
      .map((condition) => condition.trim())
      .filter(Boolean)
    if (pendingAction.requiresConditions && conditionList.length === 0) {
      setError('At least one approval condition is required')
      return
    }
    setReasonOpen(false)
    void runAction(
      pendingAction.application,
      pendingAction.action,
      reason.trim(),
      pendingAction.requiresConditions
        ? { conditions: conditionList }
        : pendingAction.details || {},
    )
  }

  const uploadDocument = async (
    application: LoanApplication,
    documentType: 'identity' | 'income' | 'debt',
    document: File,
  ) => {
    if (!actor) return
    setBusy(true)
    setError('')
    try {
      const updated = await uploadLoanDocument(actor, application._id, application.version, documentType, document)
      setApplications((current) => current.map((item) => item._id === updated._id ? updated : item))
      setSelected((current) => current?._id === updated._id ? updated : current)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Unable to upload the document')
    } finally {
      setBusy(false)
    }
  }

  const updateCompleteness = async (
    application: LoanApplication,
    key: LoanCompletenessChecklistItem['key'],
    complete: boolean,
  ) => {
    if (!actor) return
    const checklist = application.completenessChecklist.map((item) => item.key === key ? { ...item, complete } : item)
    setBusy(true)
    setError('')
    try {
      const updated = await updateLoanCompleteness(actor, application._id, application.version, checklist)
      setApplications((current) => current.map((item) => item._id === updated._id ? updated : item))
      setSelected((current) => current?._id === updated._id ? updated : current)
    } catch (checklistError) {
      setError(checklistError instanceof Error ? checklistError.message : 'Unable to update the completeness checklist')
    } finally {
      setBusy(false)
    }
  }

  const saveMonthlyDebts = async (application: LoanApplication) => {
    if (!actor || actor.role !== 'LoanOfficer') return
    const amount = parseMoneyInput(monthlyDebtsInput)
    if (!Number.isFinite(amount) || amount < 0) {
      setError('Enter a valid non-negative monthly debt amount')
      return
    }
    const monthlyDebtsMinor = toUsdMinor(amount)
    if (!Number.isSafeInteger(monthlyDebtsMinor)) {
      setError('Monthly debts must be a safe amount')
      return
    }

    setBusy(true)
    setError('')
    try {
      const updated = await updateLoanFinancials(actor, application._id, application.version, monthlyDebtsMinor)
      setApplications((current) => current.map((item) => item._id === updated._id ? updated : item))
      setSelected((current) => current?._id === updated._id ? updated : current)
      setMonthlyDebtsInput(usdMinorToDisplay(updated.monthlyDebtsMinor).toFixed(2))
    } catch (financialsError) {
      setError(financialsError instanceof Error ? financialsError.message : 'Unable to update monthly debts')
    } finally {
      setBusy(false)
    }
  }

  const addInternalNote = async (application: LoanApplication) => {
    if (!actor || !noteText.trim()) {
      setError('A note is required')
      return
    }
    setBusy(true)
    setError('')
    try {
      const updated = await addLoanNote(actor, application._id, application.version, noteText.trim())
      setApplications((current) => current.map((item) => item._id === updated._id ? updated : item))
      setSelected((current) => current?._id === updated._id ? updated : current)
      setNoteText('')
    } catch (noteError) {
      setError(noteError instanceof Error ? noteError.message : 'Unable to add the internal note')
    } finally {
      setBusy(false)
    }
  }

  const submitApplication = async () => {
    if (!actor) return
    const amount = parseMoneyInput(form.amount)
    const term = Math.max(
      config.termMonthsMin,
      Math.min(config.termMonthsMax, Number(form.termMonths)),
    )
    const gross = parseMoneyInput(form.grossIncome)
    const purpose = form.purpose === 'Others' ? form.otherPurpose : form.purpose

    if (!form.applicantName.trim() || !purpose.trim() || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(gross) || gross <= 0) {
      setError('Complete the required fields with valid positive amounts')
      return
    }
    if (!Number.isSafeInteger(term) || term < config.termMonthsMin || term > config.termMonthsMax) {
      setError(`Term must be a whole number from ${config.termMonthsMin} to ${config.termMonthsMax} months`)
      return
    }

    const amountMinor = toUsdMinor(amount)
    const grossMinor = toUsdMinor(gross)
    if (!Number.isSafeInteger(amountMinor) || !Number.isSafeInteger(grossMinor)) {
      setError('Money fields must be safe integer values')
      return
    }

    const payload: CreateLoanPayload = {
      applicantName: form.applicantName.trim(),
      purpose: purpose.trim(),
      amountMinor,
      termMonths: term,
      grossMonthlyIncomeMinor: grossMinor,
    }

    setBusy(true)
    setError('')

    try {
      const saved = editingApplication
        ? await updateLoan(actor, editingApplication._id, editingApplication.version, payload)
        : await createLoan(actor, payload)
      setApplications((current) => editingApplication
        ? current.map((item) => item._id === saved._id ? saved : item)
        : [saved, ...current])
      setCreateOpen(false)
      setEditOpen(false)
      setEditingApplication(null)
      setForm({ applicantName: actor.name, purpose: '', otherPurpose: '', amount: '', termMonths: '36', grossIncome: '' })
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to create the loan application')
    } finally {
      setBusy(false)
    }

  }

  const submitSettings = async () => {
    if (!actor || actor.role !== 'Admin') return
    const values = {
      annualRateBasisPoints: Number(settingsForm.annualRateBasisPoints),
      dtiThresholdBasisPoints: Number(settingsForm.dtiThresholdBasisPoints),
      amountMinorMin: Number(settingsForm.amountMinorMin),
      amountMinorMax: Number(settingsForm.amountMinorMax),
      totalAvailableFundsMinor: Number(settingsForm.totalAvailableFundsMinor),
      termMonthsMin: Number(settingsForm.termMonthsMin),
      termMonthsMax: Number(settingsForm.termMonthsMax),
      approvalLimits: Object.fromEntries(
        Object.entries(settingsForm.approvalLimits).map(([id, limit]) => [id, Number(limit)])
      ),
    }
    const integerValues = [
      values.annualRateBasisPoints,
      values.dtiThresholdBasisPoints,
      values.amountMinorMin,
      values.amountMinorMax,
      values.totalAvailableFundsMinor,
      values.termMonthsMin,
      values.termMonthsMax,
      ...Object.values(values.approvalLimits),
    ]
    if (integerValues.some((value) => !Number.isSafeInteger(value) || value < 0)
      || values.dtiThresholdBasisPoints > 10000
      || values.amountMinorMin < 1
      || values.amountMinorMax < values.amountMinorMin
      || values.totalAvailableFundsMinor < 1
      || values.termMonthsMin < 1
      || values.termMonthsMax < values.termMonthsMin
      || values.termMonthsMax > 360) {
      setError('Enter valid loan settings limits')
      return
    }

    setBusy(true)
    setError('')
    try {
      const response = await updateLoanSettings(
        actor,
        settingsVersion,
        values as LoanSettingsPayload,
      )
      setConfig({ ...response.settings, version: response.version })
      setSettingsVersion(response.version)
      setSettingsAudit(response.audit)
      setUsers(response.users)
      setSettingsForm(settingsFormFromConfig({ ...response.settings, version: response.version }))
      setSettingsOpen(false)
    } catch (settingsError) {
      setError(settingsError instanceof Error ? settingsError.message : 'Unable to update loan settings')
    } finally {
      setBusy(false)
    }
  }

  const submitReset = async () => {
    if (!actor || actor.role !== 'Admin') return
    setResetOpen(false)
    setBusy(true)
    setError('')
    try {
      const response = await resetLoanDemo(actor)
      setConfig({ ...response.settings, version: response.version })
      setSettingsVersion(response.version)
      setSettingsAudit(response.audit)
      setUsers(response.users)
      setSettingsForm(settingsFormFromConfig({ ...response.settings, version: response.version }))
      setDashboardStatusFilter('All')
      await loadApplications(actor)
      await loadDashboard(actor)
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'Unable to reset demo loan data')
    } finally {
      setBusy(false)
    }
  }

  const downloadAuditCsv = () => {
    const rows = [
      ['At', 'Actor', 'Role', 'Action', 'From', 'To', 'Reason', 'Changes'],
      ...filteredAuditEntries.map((entry) => [
        entry.at,
        entry.actorName,
        entry.role,
        entry.action,
        entry.from,
        entry.to,
        entry.reason,
        (entry.changes || []).join('; '),
      ]),
    ]
    const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'loan-audit.csv'
    link.click()
    URL.revokeObjectURL(url)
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
        {exchangeRateError && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            Live exchange rates are unavailable. EUR and PHP selection is disabled. {exchangeRateError}
          </Alert>
        )}

        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', md: 'center' }} spacing={2} mb={3}>
          <Box>
            <Typography variant="h4" fontWeight={800}>Loan Origination &amp; Approval</Typography>
            <Typography className="loans-subtitle">Demo workflow with server-enforced roles and maker-checker separation</Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <FormControl className="loans-currency-control">
              <InputLabel>Currency</InputLabel>
              <Select
                className="loans-currency-select"
                label="Currency"
                value={currency}
                onChange={(event) => {
                  const nextCurrency = currencyCodes.find((code) => code === event.target.value)
                  if (nextCurrency) changeCurrency(nextCurrency)
                }}
                MenuProps={{ slotProps: { paper: { className: 'loans-menu-paper' } } }}
              >
                {currencyCodes.map((code) => (
                  <MenuItem key={code} value={code} disabled={!exchangeRates[code]}>
                    {code}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {exchangeRateDate && (
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                FX {exchangeRateDate}
              </Typography>
            )}
            <FormControl className="loans-role-control">
              <InputLabel>Demo role</InputLabel>
              <Select
                label="Demo role"
                value={actor?.id || ''}
                onChange={(event) => setActor(users.find((user) => user.id === event.target.value) || null)}
                MenuProps={{
                  slotProps: { paper: { className: 'loans-menu-paper' } },
                }}
              >
                {users.map((user) => (
                  <MenuItem
                    key={user.id}
                    value={user.id}
                  >
                    {user.role} — {user.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <IconButton className="loans-refresh" aria-label="Refresh applications" onClick={() => actor && void loadApplications(actor)}><Refresh /></IconButton>
            {actor?.role === 'Admin' && (
              <>
                <Button variant="outlined" startIcon={<SettingsIcon />} onClick={() => setSettingsOpen(true)}>Settings</Button>
                <Button variant="outlined" startIcon={<ListAlt />} onClick={() => setAuditOpen(true)}>Audit log</Button>
                <Button variant="outlined" startIcon={<RestartAlt />} onClick={() => setResetOpen(true)}>Reset demo</Button>
              </>
            )}
            {actor?.role === 'Applicant' && (
              <Button
                variant="contained"
                startIcon={<Add />}
                onClick={() => {
                  setForm({
                    applicantName: actor.name,
                    purpose: '',
                    otherPurpose: '',
                    amount: usdMinorToDisplay(config.amountMinorMin).toFixed(2),
                    termMonths: String(Math.max(config.termMonthsMin, Math.min(config.termMonthsMax, 36))),
                    grossIncome: '',
                  })
                  setEditingApplication(null)
                  setEditOpen(false)
                  setCreateOpen(true)
                }}
              >
                New application
              </Button>
            )}
          </Stack>
        </Stack>

        <Box className="loans-hero">
          <Box className="loans-hero-copy">
            <Typography variant="overline">A clearer loan journey</Typography>
            <Typography variant="h3">Funding that fits your goals.</Typography>
            <Typography variant="body1">
              Follow each application from first steps through review, with the details and next actions easy to find.
            </Typography>
          </Box>
          <Box className="loans-hero-visual">
            <img
              className="loans-hero-image loans-hero-image-primary"
              src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1400&q=80"
              alt="Small business owners discussing plans together"
              loading="lazy"
            />
            <img
              className="loans-hero-image loans-hero-image-secondary"
              src="https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=900&q=80"
              alt="Business advisers reviewing a funding plan"
              loading="lazy"
            />
            <Paper className="loans-hero-card">
              <Typography variant="caption">YOUR APPLICATION</Typography>
              <Typography variant="h6">Clear steps. Helpful updates.</Typography>
              <Typography variant="body2">Review status and next actions in one place.</Typography>
            </Paper>
          </Box>
        </Box>

        {actor?.role === 'Admin' && dashboard ? (
          <Box className="loans-dashboard">
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} mb={2}>
              <Paper><Typography variant="caption">OVERDUE ITEMS</Typography><Typography variant="h5">{dashboard.overdueCount}</Typography></Paper>
              <Paper><Typography variant="caption">APPROVAL RATE</Typography><Typography variant="h5">{dashboard.approvalRate.toFixed(1)}%</Typography></Paper>
              <ButtonBase
                className={dashboardStatusFilter === 'All' ? 'loan-dashboard-card selected' : 'loan-dashboard-card'}
                onClick={() => setDashboardStatusFilter('All')}
              >
                <Typography variant="caption">ALL STATUSES</Typography>
                <Typography variant="h5">{applications.length}</Typography>
              </ButtonBase>
            </Stack>
            <Box className="loans-status-cards">
              {(Object.keys(statusLabel) as LoanStatus[]).map((status) => (
                <ButtonBase
                  key={status}
                  className={dashboardStatusFilter === status ? 'loan-dashboard-card selected' : 'loan-dashboard-card'}
                  onClick={() => setDashboardStatusFilter(status)}
                >
                  <Typography variant="caption">{statusLabel[status]}</Typography>
                  <Typography variant="h5">{dashboard.countByStatus[status]}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Avg {formatMinutes(dashboard.averageMinutesByStatus[status])}
                  </Typography>
                </ButtonBase>
              ))}
            </Box>
            <Paper className="loan-funding-panel">
              <Typography variant="h6">Funding and earnings estimate</Typography>
              <Typography variant="body2" color="text.secondary">
                Report only; approvals are not blocked by the estimated balance. Interest assumes every listed loan is fully repaid.
              </Typography>
              <Box className="loan-funding-summary" mt={2}>
                <Box>
                  <Typography variant="caption">AVAILABLE FUNDING POOL</Typography>
                  <Typography variant="h6">{money(config.totalAvailableFundsMinor)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption">APPROVED / DISBURSED PRINCIPAL</Typography>
                  <Typography variant="h6">{money(fundingProjection.committedFundsMinor)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption">ESTIMATED REMAINING FUNDS</Typography>
                  <Typography variant="h6">{money(fundingProjection.remainingFundsMinor)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption">POTENTIAL PIPELINE INTEREST</Typography>
                  <Typography variant="h6">{money(fundingProjection.projectedInterestMinor)}</Typography>
                </Box>
              </Box>
              <TableContainer className="loan-funding-table">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Reference</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Funds needed</TableCell>
                      <TableCell align="right">Estimated interest if funded</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {applications.map((application) => {
                      const isEligible = !['Declined', 'Withdrawn'].includes(application.status)
                      const repaymentMinor = application.newMonthlyPaymentMinor * application.termMonths
                      const estimatedInterestMinor = isEligible && Number.isSafeInteger(repaymentMinor)
                        ? Math.max(0, repaymentMinor - application.amountMinor)
                        : 0
                      return (
                        <TableRow key={application._id}>
                          <TableCell>{application.reference}</TableCell>
                          <TableCell>{statusLabel[application.status]}</TableCell>
                          <TableCell align="right">{money(application.amountMinor)}</TableCell>
                          <TableCell align="right">{isEligible ? money(estimatedInterestMinor) : '—'}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          </Box>
        ) : (
          <Box className="loans-summary">
            <Paper><Typography variant="caption">OPEN</Typography><Typography variant="h5">{summary.open}</Typography></Paper>
            <Paper><Typography variant="caption">PENDING APPROVAL</Typography><Typography variant="h5">{summary.approval}</Typography></Paper>
            <Paper><Typography variant="caption">RISK FLAGS</Typography><Typography variant="h5" className="risk-value">{summary.risk}</Typography></Paper>
            <Paper><Typography variant="caption">DISBURSED</Typography><Typography variant="h5">{summary.disbursed}</Typography></Paper>
          </Box>
        )}

        {actor?.role === 'LoanOfficer' && (
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} mb={2}>
            <TextField
              label="Search queue"
              value={queueSearch}
              onChange={(event) => setQueueSearch(event.target.value)}
              size="small"
              fullWidth
            />
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={queueStatus}
                onChange={(event) => setQueueStatus(event.target.value)}
                MenuProps={{ slotProps: { paper: { className: 'loans-menu-paper' } } }}
              >
                <MenuItem value="All">All statuses</MenuItem>
                <MenuItem value="Submitted">Submitted</MenuItem>
                <MenuItem value="UnderReview">Under review</MenuItem>
                <MenuItem value="InfoRequested">Information requested</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Sort</InputLabel>
              <Select
                label="Sort"
                value={queueSort}
                onChange={(event) => setQueueSort(event.target.value)}
                MenuProps={{ slotProps: { paper: { className: 'loans-menu-paper' } } }}
              >
                <MenuItem value="age-desc">Oldest in status</MenuItem>
                <MenuItem value="age-asc">Newest in status</MenuItem>
                <MenuItem value="reference">Reference</MenuItem>
                <MenuItem value="created-desc">Newest application</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        )}

        {displayedApplications.length === 0 ? (
          <Stack alignItems="center" py={8}>
            <Typography variant="body1" color="text.secondary">No applications found.</Typography>
          </Stack>
        ) : (
          <Stack spacing={2} className="loan-status-groups">
            {displayedApplicationGroups.map((group) => (
              <Box key={group.status} className="loan-status-group">
                <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                  <Typography variant="h6">{statusLabel[group.status]}</Typography>
                  <Chip size="small" label={group.applications.length} color={statusColor[group.status]} />
                </Stack>
                <TableContainer component={Paper} className="loans-table">
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Reference</TableCell><TableCell>Applicant</TableCell><TableCell>Purpose</TableCell>
                        <TableCell>Amount</TableCell><TableCell>DTI</TableCell><TableCell>Status</TableCell>
                        {actor?.role === 'LoanOfficer' && (
                          <>
                            <TableCell>Age in status</TableCell><TableCell>Claimed by</TableCell>
                          </>
                        )}
                        <TableCell align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {group.applications.map((application) => (
                        <TableRow key={application._id} hover>
                          <TableCell>
                            <Button
                              variant="text"
                              onClick={() => {
                                setSelected(application)
                                setInfoReply(application.infoRequest?.reply || '')
                                setMonthlyDebtsInput(application.monthlyDebtsEnteredById
                                  ? usdMinorToDisplay(application.monthlyDebtsMinor).toFixed(2)
                                  : '')
                              }}
                            >
                              {application.reference}
                            </Button>
                          </TableCell>
                          <TableCell>{application.applicantName}</TableCell>
                          <TableCell>{application.purpose}</TableCell>
                          <TableCell>{money(application.amountMinor)}</TableCell>
                          <TableCell>
                            <Stack direction="row" alignItems="center" spacing={0.5}>
                              <span>{(application.dtiBasisPoints / 100).toFixed(1)}%</span>
                              {application.riskFlag && <WarningAmber fontSize="small" color="warning" />}
                            </Stack>
                          </TableCell>
                          <TableCell><Chip className="loan-status-chip" label={statusLabel[application.status]} size="small" color={statusColor[application.status]} /></TableCell>
                          {actor?.role === 'LoanOfficer' && (
                            <>
                              <TableCell>{ageInStatus(application.statusEnteredAt)}</TableCell>
                              <TableCell>{application.claimedByName || 'Unclaimed'}</TableCell>
                            </>
                          )}
                          <TableCell align="right">
                            <LoanActionsDropdown
                              actions={availableActions(application)}
                              busy={busy}
                              onAction={(item) => handleAction(application, item)}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            ))}
          </Stack>
        )}
      </Container>

      <Dialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { className: 'loans-dialog' } }}
      >
        <DialogTitle>Loan settings</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Annual interest rate (%)"
              type="number"
              value={(Number(settingsForm.annualRateBasisPoints) / 100).toFixed(2)}
              slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
              onChange={(event) => setSettingsForm({
                ...settingsForm,
                annualRateBasisPoints: String(Math.round(Number(event.target.value) * 100)),
              })}
            />
            <TextField
              label="DTI threshold (basis points)"
              type="number"
              value={settingsForm.dtiThresholdBasisPoints}
              onChange={(event) => setSettingsForm({ ...settingsForm, dtiThresholdBasisPoints: event.target.value })}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField
                label={`Minimum amount (${currency})`}
                type="number"
                value={usdMinorToDisplay(Number(settingsForm.amountMinorMin)).toFixed(2)}
                onChange={(event) => setSettingsForm({
                  ...settingsForm,
                  amountMinorMin: event.target.value === '' ? '' : String(toUsdMinor(Number(event.target.value))),
                })}
              />
              <TextField
                label={`Maximum amount (${currency})`}
                type="number"
                value={usdMinorToDisplay(Number(settingsForm.amountMinorMax)).toFixed(2)}
                onChange={(event) => setSettingsForm({
                  ...settingsForm,
                  amountMinorMax: event.target.value === '' ? '' : String(toUsdMinor(Number(event.target.value))),
                })}
              />
            </Stack>
            <TextField
              label={`Total available funding (${currency})`}
              type="number"
              value={usdMinorToDisplay(Number(settingsForm.totalAvailableFundsMinor)).toFixed(2)}
              onChange={(event) => setSettingsForm({
                ...settingsForm,
                totalAvailableFundsMinor: event.target.value === '' ? '' : String(toUsdMinor(Number(event.target.value))),
              })}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField
                label="Minimum term (months)"
                type="number"
                value={settingsForm.termMonthsMin}
                onChange={(event) => setSettingsForm({ ...settingsForm, termMonthsMin: event.target.value })}
              />
              <TextField
                label="Maximum term (months)"
                type="number"
                value={settingsForm.termMonthsMax}
                onChange={(event) => setSettingsForm({ ...settingsForm, termMonthsMax: event.target.value })}
              />
            </Stack>
            {users.filter((user) => user.role === 'Approver').map((user) => (
              <TextField
                key={user.id}
                label={`${user.name} approval limit (${currency})`}
                type="number"
                value={usdMinorToDisplay(Number(settingsForm.approvalLimits[user.id] || 0)).toFixed(2)}
                onChange={(event) => setSettingsForm({
                  ...settingsForm,
                  approvalLimits: {
                    ...settingsForm.approvalLimits,
                    [user.id]: event.target.value === '' ? '' : String(toUsdMinor(Number(event.target.value))),
                  },
                })}
              />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSettingsOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={busy} onClick={() => void submitSettings()}>Save settings</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        maxWidth="lg"
        fullWidth
        slotProps={{ paper: { className: 'loans-dialog' } }}
      >
        <DialogTitle>Loan audit log</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
              <TextField
                label="Search audit"
                value={auditSearch}
                onChange={(event) => setAuditSearch(event.target.value)}
                size="small"
                fullWidth
              />
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Action</InputLabel>
                <Select
                  label="Action"
                  value={auditAction}
                  onChange={(event) => setAuditAction(event.target.value)}
                  MenuProps={{ slotProps: { paper: { className: 'loans-menu-paper' } } }}
                >
                  <MenuItem value="All">All actions</MenuItem>
                  {[...new Set(auditEntries.map((entry) => entry.action))].sort().map((action) => (
                    <MenuItem key={action} value={action}>{action}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Actor</InputLabel>
                <Select
                  label="Actor"
                  value={auditActor}
                  onChange={(event) => setAuditActor(event.target.value)}
                  MenuProps={{ slotProps: { paper: { className: 'loans-menu-paper' } } }}
                >
                  <MenuItem value="All">All actors</MenuItem>
                  {[...new Set(auditEntries.map((entry) => entry.actorName))].sort().map((actorName) => (
                    <MenuItem key={actorName} value={actorName}>{actorName}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Button variant="outlined" startIcon={<Download />} onClick={downloadAuditCsv}>Export CSV</Button>
            </Stack>
            <TableContainer component={Paper}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>At</TableCell><TableCell>Actor</TableCell><TableCell>Action</TableCell>
                    <TableCell>From</TableCell><TableCell>To</TableCell><TableCell>Reason / changes</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredAuditEntries.map((entry, index) => (
                    <TableRow key={`${entry.at}-${entry.action}-${index}`}>
                      <TableCell>{new Date(entry.at).toISOString()}</TableCell>
                      <TableCell>{entry.actorName} ({entry.role})</TableCell>
                      <TableCell>{entry.action}</TableCell>
                      <TableCell>{entry.from}</TableCell>
                      <TableCell>{entry.to}</TableCell>
                      <TableCell>{entry.reason || (entry.changes || []).join(', ')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setAuditOpen(false)}>Close</Button></DialogActions>
      </Dialog>

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { className: 'loans-dialog' } }}
      >
        <DialogTitle>Reset demo loan data?</DialogTitle>
        <DialogContent>
          <Typography>This restores the seeded applications and default loan settings.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setResetOpen(false)}>Cancel</Button>
          <Button variant="contained" color="error" disabled={busy} onClick={() => void submitReset()}>
            Reset demo
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={createOpen || editOpen}
        onClose={() => {
          setCreateOpen(false)
          setEditOpen(false)
          setEditingApplication(null)
        }}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { className: 'loans-dialog' } }}
      >
        <DialogTitle>{editOpen ? 'Edit Draft application' : 'New loan application'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField label="Applicant name" value={form.applicantName} onChange={(event) => setForm({ ...form, applicantName: event.target.value })} />
            <FormControl fullWidth>
              <InputLabel>Loan purpose</InputLabel>
              <Select
                label="Loan purpose"
                value={form.purpose}
                onChange={(event) => setForm({ ...form, purpose: event.target.value, otherPurpose: '' })}
                MenuProps={{ slotProps: { paper: { className: 'loans-menu-paper' } } }}
              >
                {loanPurposeOptions.map((purpose) => (
                  <MenuItem key={purpose} value={purpose}>{purpose}</MenuItem>
                ))}
              </Select>
            </FormControl>
            {form.purpose === 'Others' && (
              <TextField
                label="Other loan purpose"
                value={form.otherPurpose}
                onChange={(event) => setForm({ ...form, otherPurpose: event.target.value })}
                required
              />
            )}
            <TextField
              label={`Gross monthly income (${currency})`}
              type="text"
              inputMode="decimal"
              value={form.grossIncome}
              onChange={(event) => setForm({ ...form, grossIncome: formatGroupedAmount(event.target.value) })}
            />
            <Box className="loan-slider-field">
              <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                <Typography fontWeight={700}>Requested amount</Typography>
                <Typography variant="h6">{money(toUsdMinor(amountSliderValue))}</Typography>
              </Stack>
              <Slider
                aria-label="Requested amount"
                value={amountSliderValue}
                min={minAmountValue}
                max={maxAmountValue}
                step={0.01}
                valueLabelDisplay="off"
                disabled={minAmountValue === maxAmountValue}
                onChange={(_event, value) => {
                  const amount = Array.isArray(value) ? value[0] : value
                  setForm({ ...form, amount: Number(amount).toFixed(2) })
                }}
              />
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="caption">Minimum {money(config.amountMinorMin)}</Typography>
                <Typography variant="caption">Maximum {money(config.amountMinorMax)}</Typography>
              </Stack>
            </Box>
            <Box className="loan-slider-field">
              <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                <Typography fontWeight={700}>Term</Typography>
                <Typography variant="h6">{form.termMonths} months</Typography>
              </Stack>
              <Slider
                aria-label="Loan term in months"
                value={Math.max(config.termMonthsMin, Math.min(config.termMonthsMax, Number(form.termMonths) || config.termMonthsMin))}
                min={config.termMonthsMin}
                max={config.termMonthsMax}
                step={1}
                marks
                valueLabelDisplay="off"
                disabled={config.termMonthsMin === config.termMonthsMax}
                onChange={(_event, value) => {
                  const months = Array.isArray(value) ? value[0] : value
                  setForm({ ...form, termMonths: String(months) })
                }}
              />
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="caption">Minimum {config.termMonthsMin} months</Typography>
                <Typography variant="caption">Maximum {config.termMonthsMax} months</Typography>
              </Stack>
            </Box>
            <Paper className="loan-payment-estimate">
              <Typography variant="caption">ESTIMATED MONTHLY PAYMENT</Typography>
              <Typography variant="h5">{paymentEstimate === null ? 'Enter an amount and term' : money(paymentEstimate)}</Typography>
              <Typography variant="body2" color="text.secondary">
                Calculated at {(config.annualRateBasisPoints / 100).toFixed(2)}% annual interest.
              </Typography>
            </Paper>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => {
            setCreateOpen(false)
            setEditOpen(false)
            setEditingApplication(null)
          }}>
            Cancel
          </Button>
          <Button variant="contained" disabled={busy} onClick={() => void submitApplication()}>
            {editOpen ? 'Save changes' : 'Create Draft'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={reasonOpen}
        onClose={() => setReasonOpen(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { className: 'loans-dialog' } }}
      >
        <DialogTitle>{pendingAction?.label}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            {pendingAction?.action === 'replyInfo' ? (
              <TextField
                autoFocus
                multiline
                minRows={3}
                fullWidth
                label="Your reply"
                value={infoReply}
                onChange={(event) => setInfoReply(event.target.value)}
              />
            ) : (
              <TextField
                autoFocus
                multiline
                minRows={3}
                fullWidth
                label={pendingAction?.action.startsWith('recommend') ? 'Rationale' : 'Reason'}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            )}
            {pendingAction?.requiresConditions && (
              <TextField
                multiline
                minRows={3}
                fullWidth
                label="Approval conditions (one per line)"
                value={conditions}
                onChange={(event) => setConditions(event.target.value)}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setReasonOpen(false)}>Cancel</Button><Button variant="contained" onClick={submitReason}>Confirm</Button></DialogActions>
      </Dialog>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { className: 'loans-dialog' } }}
      >
        <DialogTitle>{confirmAction?.kind === 'delete' ? 'Delete Draft?' : 'Withdraw application?'}</DialogTitle>
        <DialogContent>
          <Typography>
            {confirmAction?.kind === 'delete'
              ? 'This permanently deletes the Draft application.'
              : 'This withdraws the application and cannot be undone.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button variant="contained" color={confirmAction?.kind === 'delete' ? 'error' : 'primary'} onClick={() => void submitConfirm()}>
            Confirm
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        maxWidth="md"
        fullWidth
        slotProps={{ paper: { className: 'loans-dialog' } }}
      >
        {selected && (
          <>
            <DialogTitle>{selected.reference} — {statusLabel[selected.status]}</DialogTitle>
            <DialogContent>
              <Stack spacing={2}>
                {actor?.role === 'Approver' && (
                  <Typography variant="h6">Approval review packet</Typography>
                )}
                <Box className="loan-detail-grid">
                  <Paper><Typography variant="caption">APPLICANT</Typography><Typography>{selected.applicantName}</Typography></Paper>
                  <Paper><Typography variant="caption">PURPOSE</Typography><Typography>{selected.purpose}</Typography></Paper>
                  <Paper><Typography variant="caption">AMOUNT</Typography><Typography>{money(selected.amountMinor)}</Typography></Paper>
                  <Paper><Typography variant="caption">TERM</Typography><Typography>{selected.termMonths} months</Typography></Paper>
                  <Paper><Typography variant="caption">DTI</Typography><Typography>{(selected.dtiBasisPoints / 100).toFixed(1)}%</Typography></Paper>
                </Box>
                <Alert severity="info">{nextStep(selected.status)}</Alert>
                {selected.riskFlag && <Alert severity="warning">Debt-to-income exceeds the 40% demo risk threshold. This is a flag, not an automatic decline.</Alert>}
                {(actor?.role === 'Underwriter' || actor?.role === 'Approver') && (
                  <Paper className="loan-risk-panel">
                    <Typography variant="h6">Fixed-rule risk panel</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Explainable rules only; no automated scoring or AI.
                    </Typography>
                    <Box className="loan-risk-grid" mt={2}>
                      <Box>
                        <Typography variant="caption">GROSS MONTHLY INCOME</Typography>
                        <Typography>{money(selected.riskAssessment.dtiBreakdown.grossMonthlyIncomeMinor)}</Typography>
                      </Box>
                      <Box>
                        <Typography variant="caption">MONTHLY DEBT</Typography>
                        <Typography>{money(selected.riskAssessment.dtiBreakdown.monthlyDebtsMinor)}</Typography>
                      </Box>
                      <Box>
                        <Typography variant="caption">ESTIMATED PAYMENT</Typography>
                        <Typography>{money(selected.riskAssessment.dtiBreakdown.newMonthlyPaymentMinor)}</Typography>
                      </Box>
                      <Box>
                        <Typography variant="caption">TOTAL MONTHLY OBLIGATION</Typography>
                        <Typography>{money(selected.riskAssessment.dtiBreakdown.totalMonthlyObligationMinor)}</Typography>
                      </Box>
                      <Box>
                        <Typography variant="caption">DTI</Typography>
                        <Typography>{(selected.riskAssessment.dtiBasisPoints / 100).toFixed(1)}%</Typography>
                      </Box>
                      <Box>
                        <Typography variant="caption">LOAN-TO-INCOME</Typography>
                        <Typography>{(selected.riskAssessment.loanToIncomeBasisPoints / 10000).toFixed(2)}x annual income</Typography>
                      </Box>
                    </Box>
                    <Divider sx={{ my: 2 }} />
                    <Typography variant="subtitle2">Triggered fixed-rule flags</Typography>
                    {selected.riskAssessment.flags.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">No fixed-rule flags.</Typography>
                    ) : (
                      <Stack spacing={1} mt={1}>
                        {selected.riskAssessment.flags.map((flag) => (
                          <Box key={flag.code}>
                            <Typography fontWeight={700}>{flag.label}</Typography>
                            <Typography variant="body2" color="text.secondary">Rule: {flag.rule}</Typography>
                          </Box>
                        ))}
                      </Stack>
                    )}
                  </Paper>
                )}
                {(actor?.role === 'Underwriter' || actor?.role === 'Approver') && selected.underwriting && (
                  <Paper className="loan-underwriting">
                    <Typography variant="h6">Underwriting recommendation</Typography>
                    <Typography fontWeight={700}>{selected.underwriting.recommendation}</Typography>
                    <Typography variant="body2">Rationale: {selected.underwriting.rationale}</Typography>
                    {selected.underwriting.conditions.length > 0 && (
                      <Stack spacing={0.5} mt={1}>
                        {selected.underwriting.conditions.map((condition, index) => (
                          <Typography variant="body2" key={`${condition}-${index}`}>• {condition}</Typography>
                        ))}
                      </Stack>
                    )}
                    {actor?.role === 'Approver' && (
                      <Paper className="loan-approval-panel">
                        <Typography variant="h6">Approval status</Typography>
                        <Typography variant="body2">
                          Approval limit: {typeof actor.approvalLimitMinor === 'number'
                            ? money(actor.approvalLimitMinor)
                            : 'Not configured'}
                        </Typography>
                        {selected.approvalRecords.length === 0 ? (
                          <Typography variant="body2" color="text.secondary">No approver has recorded approval.</Typography>
                        ) : (
                          <Stack spacing={0.5} mt={1}>
                            {selected.approvalRecords.map((record, index) => (
                              <Typography variant="body2" key={`${record.approverId}-${index}`}>
                                {record.approverName} — limit {money(record.approvalLimitMinor)} — {new Date(record.approvedAt).toISOString()}
                              </Typography>
                            ))}
                          </Stack>
                        )}
                      </Paper>
                    )}
                    {actor?.role === 'Approver' && selected.approvalConditions.length > 0 && (
                      <Paper className="loan-approval-conditions">
                        <Typography variant="h6">Approval conditions</Typography>
                        <Stack spacing={1} mt={1}>
                          {selected.approvalConditions.map((condition) => (
                            <Box key={condition.id}>
                              <Typography fontWeight={700}>{condition.text}</Typography>
                              <Typography variant="body2" color="text.secondary">
                                {condition.cleared
                                  ? condition.clearedAt
                                    ? `Cleared ${new Date(condition.clearedAt).toISOString()}`
                                    : 'Cleared'
                                  : 'Not cleared'}
                              </Typography>
                            </Box>
                          ))}
                        </Stack>
                      </Paper>
                    )}
                  </Paper>
                )}
                {selected.infoRequest && (
                  <Paper className="loan-info-request">
                    <Typography variant="h6">Information requested</Typography>
                    <Typography>{selected.infoRequest.request}</Typography>
                    {selected.status === 'InfoRequested' && (
                      <TextField
                        fullWidth
                        multiline
                        minRows={3}
                        label="Your reply"
                        value={infoReply}
                        onChange={(event) => setInfoReply(event.target.value)}
                        sx={{ mt: 2 }}
                      />
                    )}
                    {selected.infoRequest.reply && selected.status !== 'InfoRequested' && (
                      <Typography variant="body2" sx={{ mt: 1 }}>Your reply: {selected.infoRequest.reply}</Typography>
                    )}
                  </Paper>
                )}
                {actor?.role === 'LoanOfficer' && selected.status === 'Submitted' && (
                  <Paper className="loan-completeness">
                    <Typography variant="h6">Completeness checklist</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Every required item and the monthly-debt review must be complete before sending to underwriting.
                    </Typography>
                    <FormGroup>
                      {selected.completenessChecklist.map((item) => (
                        <FormControlLabel
                          key={item.key}
                          control={
                            <Checkbox
                              checked={item.complete}
                              disabled={busy}
                              onChange={(event) => void updateCompleteness(selected, item.key, event.target.checked)}
                            />
                          }
                          label={item.label}
                        />
                      ))}
                    </FormGroup>
                  </Paper>
                )}
                {actor?.role === 'LoanOfficer' && ['Submitted', 'UnderReview'].includes(selected.status) && (
                  <Paper className="loan-financial-input">
                    <Typography variant="h6">Monthly debts</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Enter existing monthly debts in {currency}. {selected.monthlyDebtsEnteredById
                        ? 'A Loan Officer has recorded this amount.'
                        : 'This is required before sending the application to underwriting.'}
                    </Typography>
                    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1} mt={1}>
                      <TextField
                        label={`Monthly debts (${currency})`}
                        type="text"
                        inputMode="decimal"
                        value={monthlyDebtsInput}
                        onChange={(event) => setMonthlyDebtsInput(formatGroupedAmount(event.target.value))}
                        disabled={busy}
                      />
                      <Button variant="contained" disabled={busy} onClick={() => void saveMonthlyDebts(selected)}>
                        Save monthly debts
                      </Button>
                    </Stack>
                  </Paper>
                )}
                {(actor?.role === 'LoanOfficer' || actor?.role === 'Approver') && (
                  <Paper className="loan-internal-notes">
                    <Typography variant="h6">Internal notes</Typography>
                    <Stack spacing={1} mt={1}>
                      {(selected.internalNotes || []).map((note, index) => (
                        <Box key={`${note.at}-${index}`}>
                          <Typography fontWeight={700}>{note.actorName} ({note.role})</Typography>
                          <Typography variant="body2">{note.note}</Typography>
                        </Box>
                      ))}
                      {actor?.role === 'LoanOfficer' && (
                        <>
                          <TextField
                            fullWidth
                            multiline
                            minRows={2}
                            label="Add internal note"
                            value={noteText}
                            onChange={(event) => setNoteText(event.target.value)}
                          />
                          <Button variant="outlined" disabled={busy} onClick={() => void addInternalNote(selected)}>
                            Add note
                          </Button>
                        </>
                      )}
                    </Stack>
                  </Paper>
                )}
                <Divider />
                <Typography variant="h6">Document checklist</Typography>
                <Stack spacing={1}>
                  {selected.documentChecklist.map((item) => (
                    <Paper key={item.type} className="loan-document-item">
                      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1}>
                        <Box>
                          <Typography fontWeight={700}>{item.label}{item.required ? ' (required)' : ''}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {item.status === 'Uploaded' ? item.fileName : 'Not uploaded'}
                          </Typography>
                        </Box>
                        {actor?.role === 'Applicant' && ['Draft', 'Submitted', 'InfoRequested'].includes(selected.status) && (
                          <Button
                            component="label"
                            variant="outlined"
                            startIcon={<UploadFile />}
                            disabled={busy}
                          >
                            Upload
                            <input
                              hidden
                              accept=".pdf,.png,.jpg,.jpeg"
                              type="file"
                              onChange={(event) => {
                                const file = event.target.files?.[0]
                                if (file) void uploadDocument(selected, item.type, file)
                                event.target.value = ''
                              }}
                            />
                          </Button>
                        )}
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
                <Divider />
                <Typography variant="h6">Status timeline</Typography>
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
              <LoanActionsDropdown
                actions={availableActions(selected)}
                busy={busy}
                onAction={(item) => handleAction(selected, item)}
              />
              <Button onClick={() => setSelected(null)}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  )
}
