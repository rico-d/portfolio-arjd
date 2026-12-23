import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import {
  ArrowBack, Block, CheckCircle, Description, ExpandMore, FileDownload,
  OpenInNew, PictureAsPdf, Refresh, SaveAlt, UploadFile, Visibility, WarningAmber,
} from '@mui/icons-material'
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, AppBar, Box, Button,
  Checkbox, Chip, CircularProgress, Container, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, IconButton, MenuItem, Paper, Radio, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Toolbar, Typography,
} from '@mui/material'
import { useNavigate } from 'react-router-dom'
import {
  analyzeIntake, exportIntakeReport, fetchIntakeAdminSamples, fetchIntakeAudit,
  fetchIntakeCases, fetchIntakeCase, fetchIntakeDocument, fetchIntakeDocuments,
  fetchIntakeSamples, fetchIntakeSettings, fetchIntakeUsers, performIntakeAction,
  saveIntakeDraft, saveIntakeReport, updateIntakeAdminSample, updateIntakeSettings,
  uploadIntakeDocument, uploadIntakePackage,
} from '../components/intake/api'
import type {
  IntakeApplication, IntakeAuditCase, IntakeCase, IntakeComparison, IntakeDocument,
  IntakeSample, IntakeSettings, IntakeSummary, IntakeUser,
} from '../components/intake/types'
import './DocumentIntake.scss'

const initialApplication: IntakeApplication = {
  fullName: 'Avery Applicant',
  employer: 'Northstar Labs',
  declaredMonthlyIncome: 8000,
  declaredMonthlyDebtPayments: 900,
  requestedAmount: 25000,
  termMonths: 36,
}

const DEMO_LOAN_OFFICER_ID = '000000000000000000000002'

type PackageDocumentType = 'payslip' | 'identity' | 'bank_statement'

const FIELD_LABELS: Record<string, string> = {
  employeeName: 'Employee name',
  employer: 'Employer',
  payPeriod: 'Pay period',
  grossPay: 'Gross pay',
  netPay: 'Net pay',
  payFrequency: 'Pay frequency',
  accountHolderName: 'Account holder name',
  statementPeriod: 'Statement period',
  salaryDeposits: 'Salary deposits',
  recurringDebtPayments: 'Recurring debt payments',
}

const MONEY_FIELDS = new Set(['grossPay', 'netPay', 'salaryDeposits', 'recurringDebtPayments'])
const DATE_RANGE_FIELDS = new Set(['payPeriod', 'statementPeriod'])
const moneyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
})
const dateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

type ApplicationErrors = Partial<Record<keyof IntakeApplication, string>>

function validateApplication(application: IntakeApplication): ApplicationErrors {
  const errors: ApplicationErrors = {}
  if (!application.fullName.trim()) errors.fullName = 'Full name is required'
  if (!application.employer.trim()) errors.employer = 'Employer is required'
  if (!Number.isFinite(application.declaredMonthlyIncome) || application.declaredMonthlyIncome < 0) {
    errors.declaredMonthlyIncome = 'Enter a valid monthly income'
  }
  if (!Number.isFinite(application.declaredMonthlyDebtPayments) || application.declaredMonthlyDebtPayments < 0) {
    errors.declaredMonthlyDebtPayments = 'Enter valid monthly debt payments'
  }
  if (!Number.isFinite(application.requestedAmount) || application.requestedAmount <= 0) {
    errors.requestedAmount = 'Requested amount must be positive'
  }
  if (!Number.isSafeInteger(application.termMonths) || application.termMonths <= 0) {
    errors.termMonths = 'Term must be a positive whole number'
  }
  return errors
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date)
}

function formatDateRange(value: string) {
  const [start, end] = value.split(' to ')
  return end ? `${formatDate(start)} to ${formatDate(end)}` : value
}

function formatFieldValue(fieldName: string, value: unknown) {
  if (value === null || value === undefined || value === '') return 'Missing'
  if (MONEY_FIELDS.has(fieldName)) return moneyFormatter.format(Number(value))
  if (DATE_RANGE_FIELDS.has(fieldName) && typeof value === 'string') return formatDateRange(value)
  if (fieldName === 'payFrequency' && typeof value === 'string') {
    return value.charAt(0).toUpperCase() + value.slice(1)
  }
  return String(value)
}

function formatComparisonValue(field: IntakeComparison['field'], value: unknown) {
  if (value === null || value === undefined || value === '') return 'Missing'
  if (field === 'income') return moneyFormatter.format(Number(value))
  return String(value)
}

function statusChipColor(status: IntakeSummary['status']): 'success' | 'warning' | 'error' {
  if (status === 'Clear') return 'success'
  if (status === 'Needs review') return 'warning'
  return 'error'
}

function comparisonChipColor(status: IntakeComparison['status']): 'success' | 'warning' | 'default' {
  if (status === 'match') return 'success'
  if (status === 'mismatch') return 'warning'
  return 'default'
}

function statusIcon(status: IntakeSummary['status']) {
  if (status === 'Clear') return <CheckCircle />
  if (status === 'Needs review') return <WarningAmber />
  return <Block />
}

function triggerBlobDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function openBlob(blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function DocumentIntake() {
  const navigate = useNavigate()
  const [application, setApplication] = useState<IntakeApplication>(initialApplication)
  const [samples, setSamples] = useState<IntakeSample[]>([])
  const [documentFile, setDocumentFile] = useState<File | null>(null)
  const [packageFiles, setPackageFiles] = useState<File[]>([])
  const [packageTypes, setPackageTypes] = useState<PackageDocumentType[]>([])
  const [dragActive, setDragActive] = useState(false)
  const [highlightedFieldName, setHighlightedFieldName] = useState('')
  const [documentPickerOpen, setDocumentPickerOpen] = useState(false)
  const [selectedSampleId, setSelectedSampleId] = useState('')
  const [selectingDocument, setSelectingDocument] = useState(false)
  const [loadingSamples, setLoadingSamples] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const [intakeCase, setIntakeCase] = useState<IntakeCase | null>(null)
  const [intakeCases, setIntakeCases] = useState<IntakeCase[]>([])
  const [demoUsers, setDemoUsers] = useState<IntakeUser[]>([])
  const [actorId, setActorId] = useState(DEMO_LOAN_OFFICER_ID)
  const [exportingReport, setExportingReport] = useState(false)
  const [savingReport, setSavingReport] = useState(false)
  const [documents, setDocuments] = useState<IntakeDocument[]>([])
  const [documentFilter, setDocumentFilter] = useState<'all' | 'report'>('all')
  const [loadingDocuments, setLoadingDocuments] = useState(true)
  const [documentActionId, setDocumentActionId] = useState('')
  const [workflowReason, setWorkflowReason] = useState('')
  const [workflowFindingCode, setWorkflowFindingCode] = useState('')
  const [workflowConditions, setWorkflowConditions] = useState('')
  const [signatureConfirmed, setSignatureConfirmed] = useState(false)
  const [workflowBusy, setWorkflowBusy] = useState(false)
  const [intakeSettings, setIntakeSettings] = useState<IntakeSettings | null>(null)
  const [settingsVersion, setSettingsVersion] = useState(1)
  const [adminAudit, setAdminAudit] = useState<IntakeAuditCase[]>([])
  const [adminSamples, setAdminSamples] = useState<IntakeSample[]>([])
  const [adminSampleId, setAdminSampleId] = useState('')
  const [adminSampleName, setAdminSampleName] = useState('')
  const [adminSampleDescription, setAdminSampleDescription] = useState('')

  const applicationErrors = validateApplication(application)
  const hasApplicationErrors = Object.keys(applicationErrors).length > 0
  const actorRole = demoUsers.find((user) => user.id === actorId)?.role
  const highlightedField = highlightedFieldName
    ? intakeCase?.extracted?.[highlightedFieldName]
    : undefined
  const sourceUrl = highlightedField?.sourceFileName
    ? `/document-intake-test-data/${encodeURIComponent(highlightedField.sourceFileName)}`
    : ''
  const sourceSearchText = highlightedField?.sourceSearchText || String(highlightedField?.value ?? '')
  const sourceViewerUrl = sourceUrl
    ? `${sourceUrl}#page=${highlightedField?.sourcePage || 1}&search=${encodeURIComponent(sourceSearchText)}`
    : ''

  const loadSamples = async () => {
    setLoadingSamples(true)
    setError('')
    try {
      setSamples(await fetchIntakeSamples())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load test documents')
    } finally {
      setLoadingSamples(false)
    }
  }

  useEffect(() => { void loadSamples() }, [])

  useEffect(() => {
    void fetchIntakeUsers()
      .then(setDemoUsers)
      .catch((caught) => setError(caught instanceof Error ? caught.message : 'Unable to load demo roles'))
  }, [])

  const loadCases = useCallback(async () => {
    try {
      setIntakeCases(await fetchIntakeCases(actorId))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load workflow cases')
    }
  }, [actorId])

  useEffect(() => { void loadCases() }, [loadCases])

  const loadDocuments = useCallback(async () => {
    if (actorRole === 'Applicant') {
      setDocuments([])
      setLoadingDocuments(false)
      return
    }
    setLoadingDocuments(true)
    try {
      setDocuments(await fetchIntakeDocuments(documentFilter, actorId))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load the document list')
    } finally {
      setLoadingDocuments(false)
    }
  }, [documentFilter, actorId, actorRole])

  useEffect(() => { void loadDocuments() }, [loadDocuments])

  const loadAdminData = useCallback(async () => {
    if (actorRole !== 'Admin') return
    try {
      const settings = await fetchIntakeSettings(actorId)
      setIntakeSettings(settings.settings)
      setSettingsVersion(settings.version)
      setAdminAudit(await fetchIntakeAudit(actorId))
      const samples = await fetchIntakeAdminSamples(actorId)
      setAdminSamples(samples)
      setAdminSampleId(samples[0]?.id || '')
      setAdminSampleName(samples[0]?.name || '')
      setAdminSampleDescription(samples[0]?.description || '')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load Admin data')
    }
  }, [actorId, actorRole])

  useEffect(() => { void loadAdminData() }, [loadAdminData])

  const updateApplication = (field: keyof IntakeApplication, value: string) => {
    const numericFields: Array<keyof IntakeApplication> = [
      'declaredMonthlyIncome', 'declaredMonthlyDebtPayments', 'requestedAmount', 'termMonths',
    ]
    setApplication((current) => ({
      ...current,
      [field]: numericFields.includes(field) ? (value === '' ? Number.NaN : Number(value)) : value,
    }))
    setIntakeCase(null)
    setError('')
  }

  const selectDocument = async () => {
    const sample = samples.find((item) => item.id === selectedSampleId)
    if (!sample?.fixtureUrl) return

    setSelectingDocument(true)
    setError('')
    try {
      const response = await fetch(sample.fixtureUrl)
      if (!response.ok) throw new Error('Unable to select the document')
      const blob = await response.blob()
      const fileName = sample.fixtureUrl.split('/').pop() || `${sample.id}.pdf`
      setDocumentFile(new File([blob], fileName, { type: 'application/pdf' }))
      setIntakeCase(null)
      setDocumentPickerOpen(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to select the document')
    } finally {
      setSelectingDocument(false)
    }

  }

  const acceptPackageFiles = (files: File[]) => {
    const pdfFiles = files.filter((file) => (
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    ))
    if (pdfFiles.length !== files.length) {
      setError('Only PDF documents are supported')
      return
    }
    if (pdfFiles.length > 3) {
      setError('A package can contain up to three documents')
      return
    }
    setPackageFiles(pdfFiles)
    setPackageTypes(pdfFiles.map(() => 'payslip'))
    setError('')
  }

  const handlePackageDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragActive(false)
    acceptPackageFiles(Array.from(event.dataTransfer.files))
  }

  const handlePackageInput = (event: ChangeEvent<HTMLInputElement>) => {
    acceptPackageFiles(Array.from(event.target.files || []))
  }

  const updatePackageType = (index: number, documentType: PackageDocumentType) => {
    setPackageTypes((current) => current.map((type, currentIndex) => (
      currentIndex === index ? documentType : type
    )))
  }

  const runAnalysis = async () => {
    if (hasApplicationErrors) {
      setError('Fix the highlighted application fields before analyzing')
      return
    }
    if (!documentFile) {
      setError('Choose a document to analyze')
      return
    }

    setAnalyzing(true)
    setError('')
    try {
      setIntakeCase(await analyzeIntake(application, documentFile, actorId))
      await loadCases()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to analyze the document')
    } finally {
      setAnalyzing(false)
    }
  }

  const saveDraft = async () => {
    if (actorRole !== 'Applicant') return
    setWorkflowBusy(true)
    setError('')
    try {
      setIntakeCase(await saveIntakeDraft(application, actorId))
      await loadCases()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save the draft')
    } finally {
      setWorkflowBusy(false)
    }
  }

  const uploadDocument = async () => {
    if (!intakeCase || actorRole !== 'Applicant') return
    const documents = packageFiles.length > 0 ? packageFiles : documentFile ? [documentFile] : []
    if (documents.length === 0) return
    setWorkflowBusy(true)
    setError('')
    try {
      setIntakeCase(packageFiles.length > 0
        ? await uploadIntakePackage(intakeCase.publicId, packageFiles, packageTypes, actorId)
        : await uploadIntakeDocument(intakeCase.publicId, documentFile as File, actorId))
      await loadCases()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to upload the document')
    } finally {
      setWorkflowBusy(false)
    }
  }

  const runWorkflowAction = async (
    action: string,
    details: Record<string, unknown> = {},
  ) => {
    if (!intakeCase) return
    setWorkflowBusy(true)
    setError('')
    try {
      const result = await performIntakeAction(
        intakeCase.publicId,
        action,
        actorId,
        workflowReason,
        details,
      )
      setIntakeCase(result)
      setWorkflowReason('')
      setWorkflowConditions('')
      setSignatureConfirmed(false)
      await loadCases()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update the workflow')
    } finally {
      setWorkflowBusy(false)
    }
  }

  const selectCase = async (publicId: string) => {
    try {
      setIntakeCase(await fetchIntakeCase(publicId, actorId))
      setError('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load the intake case')
    }
  }

  const retry = () => {
    if (documentFile) void runAnalysis()
    else void loadSamples()
  }

  const exportReport = async () => {
    if (!intakeCase) return
    setExportingReport(true)
    setError('')
    try {
      const blob = await exportIntakeReport(intakeCase.publicId, actorId)
      triggerBlobDownload(blob, `intake-report-${intakeCase.publicId.slice(0, 8)}.pdf`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to export the report')
    } finally {
      setExportingReport(false)
    }
  }

  const saveReport = async () => {
    if (!intakeCase) return
    setSavingReport(true)
    setError('')
    try {
      await saveIntakeReport(intakeCase.publicId, actorId)
      await loadDocuments()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save the report')
    } finally {
      setSavingReport(false)
    }
  }

  const viewDocument = async (document: IntakeDocument) => {
    setDocumentActionId(`${document.publicId}-view`)
    setError('')
    try {
      openBlob(await fetchIntakeDocument(document.publicId, actorId))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to view the document')
    } finally {
      setDocumentActionId('')
    }
  }

  const downloadDocument = async (document: IntakeDocument) => {
    setDocumentActionId(`${document.publicId}-download`)
    setError('')
    try {
      triggerBlobDownload(await fetchIntakeDocument(document.publicId, actorId), document.name)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to download the document')
    } finally {
      setDocumentActionId('')
    }
  }

  const saveAdminSettings = async () => {
    if (!intakeSettings || actorRole !== 'Admin') return
    setWorkflowBusy(true)
    setError('')
    try {
      const result = await updateIntakeSettings(intakeSettings, settingsVersion, actorId)
      setIntakeSettings(result.settings)
      setSettingsVersion(result.version)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update intake settings')
    } finally {
      setWorkflowBusy(false)
    }
  }

  const saveAdminSample = async () => {
    if (!adminSampleId || actorRole !== 'Admin') return
    setWorkflowBusy(true)
    setError('')
    try {
      const updated = await updateIntakeAdminSample(
        adminSampleId,
        adminSampleName,
        adminSampleDescription,
        actorId,
      )
      setAdminSamples((samples) => samples.map((sample) => sample.id === updated.id ? updated : sample))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update the sample document')
    } finally {
      setWorkflowBusy(false)
    }
  }

  const disabledReason = analyzing
    ? 'Analysis is in progress.'
    : loadingSamples
      ? 'Loading test documents.'
      : actorRole && !['LoanOfficer', 'Admin'].includes(actorRole)
        ? 'Analyze is available to a Loan Officer or Admin.'
      : hasApplicationErrors
        ? 'Complete the highlighted application fields.'
        : !documentFile ? 'Choose a document to enable Analyze.' : ''

  return (
    <Box className="document-intake-page">
      <AppBar position="sticky" className="document-intake-navbar" elevation={0}>
        <Toolbar>
          <IconButton aria-label="Back to home" onClick={() => navigate('/')}><ArrowBack /></IconButton>
          <Typography variant="h6" fontWeight={700}>Document Intake</Typography>
          <TextField
            select
            label="Demo role"
            value={actorId}
            onChange={(event) => {
              setActorId(event.target.value)
              setIntakeCase(null)
              setWorkflowReason('')
            }}
            size="small"
            className="role-selector"
          >
            {demoUsers.map((user) => (
              <MenuItem key={user.id} value={user.id}>{user.name} — {user.role}</MenuItem>
            ))}
          </TextField>
          <Button className="back-button" variant="outlined" onClick={() => navigate('/')}>Back to Home</Button>
        </Toolbar>
      </AppBar>

      <Container className="document-intake-content" maxWidth="lg">
        {error && (
          <Alert severity="error" className="intake-error" action={<Button color="inherit" size="small" startIcon={<Refresh />} onClick={retry}>Retry</Button>}>
            {error}
          </Alert>
        )}

        <Box className="intake-grid">
          <Paper className="intake-panel" elevation={0} component="section">
            <Typography variant="h5" component="h1" fontWeight={700}>Loan application</Typography>
            <Typography className="panel-description">Enter the application details and choose a payslip or document package.</Typography>

            <Stack spacing={2} className="application-form">
              <TextField
                label="Full name"
                value={application.fullName}
                onChange={(event) => updateApplication('fullName', event.target.value)}
                error={Boolean(applicationErrors.fullName)}
                helperText={applicationErrors.fullName || ' '}
                required
              />
              <TextField
                label="Employer"
                value={application.employer}
                onChange={(event) => updateApplication('employer', event.target.value)}
                error={Boolean(applicationErrors.employer)}
                helperText={applicationErrors.employer || ' '}
                required
              />
              <TextField
                label="Declared monthly income"
                type="number"
                value={Number.isNaN(application.declaredMonthlyIncome) ? '' : application.declaredMonthlyIncome}
                onChange={(event) => updateApplication('declaredMonthlyIncome', event.target.value)}
                error={Boolean(applicationErrors.declaredMonthlyIncome)}
                helperText={applicationErrors.declaredMonthlyIncome || ' '}
                inputProps={{ min: 0, step: 0.01 }}
                required
              />
              <TextField
                label="Declared monthly debt payments"
                type="number"
                value={Number.isNaN(application.declaredMonthlyDebtPayments) ? '' : application.declaredMonthlyDebtPayments}
                onChange={(event) => updateApplication('declaredMonthlyDebtPayments', event.target.value)}
                error={Boolean(applicationErrors.declaredMonthlyDebtPayments)}
                helperText={applicationErrors.declaredMonthlyDebtPayments || ' '}
                inputProps={{ min: 0, step: 0.01 }}
                required
              />
              <TextField
                label="Requested amount"
                type="number"
                value={Number.isNaN(application.requestedAmount) ? '' : application.requestedAmount}
                onChange={(event) => updateApplication('requestedAmount', event.target.value)}
                error={Boolean(applicationErrors.requestedAmount)}
                helperText={applicationErrors.requestedAmount || ' '}
                inputProps={{ min: 0.01, step: 0.01 }}
                required
              />
              <TextField
                label="Term in months"
                type="number"
                value={Number.isNaN(application.termMonths) ? '' : application.termMonths}
                onChange={(event) => updateApplication('termMonths', event.target.value)}
                error={Boolean(applicationErrors.termMonths)}
                helperText={applicationErrors.termMonths || ' '}
                inputProps={{ min: 1, step: 1 }}
                required
              />

              <Box className="document-upload">
                <Button
                  variant="outlined"
                  startIcon={<UploadFile />}
                  className="upload-button"
                  onClick={() => {
                    setSelectedSampleId(documentFile ? selectedSampleId : samples[0]?.id || '')
                    setDocumentPickerOpen(true)
                  }}
                  disabled={loadingSamples}
                >
                  Choose document
                </Button>
                <Typography className="upload-file-name">
                  {documentFile ? documentFile.name : 'Select a document from the test library'}
                </Typography>
              </Box>

              <Box
                className={`package-drop-zone ${dragActive ? 'drag-active' : ''}`}
                onDragEnter={(event) => {
                  event.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={() => setDragActive(false)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={handlePackageDrop}
              >
                <UploadFile />
                <Typography fontWeight={700}>Drag and drop a document package</Typography>
                <Typography variant="caption">Choose 1–3 PDF files. Each file is checked for duplicates.</Typography>
                <Button component="label" variant="outlined" size="small">
                  Browse PDFs
                  <input
                    hidden
                    multiple
                    accept=".pdf,application/pdf"
                    type="file"
                    onChange={handlePackageInput}
                  />
                </Button>
              </Box>

              {packageFiles.length > 0 && (
                <Stack spacing={1} className="package-file-list">
                  {packageFiles.map((file, index) => (
                    <Stack key={`${file.name}-${index}`} direction="row" spacing={1} alignItems="center">
                      <Typography className="package-file-name">{file.name}</Typography>
                      <TextField
                        select
                        label="Document type"
                        value={packageTypes[index] || 'payslip'}
                        onChange={(event) => updatePackageType(index, event.target.value as PackageDocumentType)}
                        size="small"
                      >
                        <MenuItem value="payslip">Payslip</MenuItem>
                        <MenuItem value="identity">Identity</MenuItem>
                        <MenuItem value="bank_statement">Bank statement</MenuItem>
                      </TextField>
                    </Stack>
                  ))}
                </Stack>
              )}

              <Button
                variant="contained"
                size="large"
                startIcon={analyzing ? <CircularProgress size={18} color="inherit" /> : <Description />}
                onClick={() => void runAnalysis()}
                disabled={Boolean(disabledReason)}
              >
                {analyzing ? 'Analyzing…' : 'Analyze'}
              </Button>
              {actorRole === 'Applicant' && (
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Button variant="outlined" onClick={() => void saveDraft()} disabled={workflowBusy || hasApplicationErrors}>
                    Save draft
                  </Button>
                  {intakeCase && (packageFiles.length > 0 || documentFile) && (
                    <Button variant="outlined" onClick={() => void uploadDocument()} disabled={workflowBusy}>
                      Upload document
                    </Button>
                  )}
                </Stack>
              )}
              {disabledReason && (
                <Typography className="disabled-reason" aria-live="polite">{disabledReason}</Typography>
              )}
            </Stack>
          </Paper>

          <Paper className="intake-panel" elevation={0} component="section">
            <Typography variant="h5" component="h2" fontWeight={700}>Analysis result</Typography>
            {!intakeCase ? (
              <Typography className="empty-result">Choose a document and analyze the application.</Typography>
            ) : (
              <Stack spacing={2} className="analysis-result">
                <Paper className="summary-card" elevation={0}>
                  <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                    <Chip
                      icon={statusIcon(intakeCase.summary?.status || 'Needs review')}
                      label={intakeCase.summary?.status || 'Workflow case'}
                      color={statusChipColor(intakeCase.summary?.status || 'Needs review')}
                      className="summary-status"
                    />
                    <Typography><strong>{intakeCase.summary?.findingCount || 0}</strong> findings</Typography>
                    <Typography><strong>{Math.round((intakeCase.summary?.overallConfidence || 0) * 100)}%</strong> overall confidence</Typography>
                    <Typography>Workflow status: <strong>{intakeCase.status}</strong></Typography>
                  </Stack>
                </Paper>

                {intakeCase.summary && actorRole !== 'Applicant' && (
                  <Stack direction="row" spacing={1} flexWrap="wrap" className="report-actions">
                    <Button
                      variant="outlined"
                      startIcon={exportingReport ? <CircularProgress size={18} color="inherit" /> : <PictureAsPdf />}
                      onClick={() => void exportReport()}
                      disabled={exportingReport || savingReport}
                    >
                      {exportingReport ? 'Exporting…' : 'Export PDF'}
                    </Button>
                    {['LoanOfficer', 'Admin'].includes(actorRole || '') && (
                      <Button
                        variant="contained"
                        startIcon={savingReport ? <CircularProgress size={18} color="inherit" /> : <SaveAlt />}
                        onClick={() => void saveReport()}
                        disabled={exportingReport || savingReport}
                      >
                        {savingReport ? 'Saving…' : 'Save to document list'}
                      </Button>
                    )}
                  </Stack>
                )}

                {intakeCase.summary && (
                  <>
                <TableContainer className="comparison-table">
                  <Table size="small" aria-label="Declared versus extracted values">
                    <TableHead>
                      <TableRow>
                        <TableCell>Field</TableCell>
                        <TableCell>Declared</TableCell>
                        <TableCell>Extracted</TableCell>
                        <TableCell>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {intakeCase.comparisons?.map((comparison) => (
                        <TableRow key={comparison.field}>
                          <TableCell>{comparison.label}</TableCell>
                          <TableCell>{formatComparisonValue(comparison.field, comparison.declared)}</TableCell>
                          <TableCell>{formatComparisonValue(comparison.field, comparison.extracted)}</TableCell>
                          <TableCell>
                            <Chip
                              label={comparison.status.charAt(0).toUpperCase() + comparison.status.slice(1)}
                              size="small"
                              color={comparisonChipColor(comparison.status)}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>

                <Box>
                  <Typography variant="h6" fontWeight={700}>Findings</Typography>
                  <Stack spacing={1} mt={1}>
                    {(intakeCase.findings?.length || 0) === 0 ? (
                      <Alert severity="success">No findings. The document is clear.</Alert>
                    ) : intakeCase.findings?.map((finding, index) => (
                      <Alert key={`${finding.code}-${index}`} severity={finding.severity === 'blocked' ? 'error' : 'warning'}>
                        <Typography fontWeight={700}>{finding.title}</Typography>
                        <Typography variant="body2">{finding.message}</Typography>
                        {finding.resolution && (
                          <Typography variant="body2">
                            {finding.resolution.status}: {finding.resolution.reason}
                          </Typography>
                        )}
                      </Alert>
                    ))}
                  </Stack>
                </Box>

                <Box>
                  <Typography variant="h6" fontWeight={700}>Extracted fields</Typography>
                  {intakeCase.packageDocuments && intakeCase.packageDocuments.length > 0 && (
                    <Alert severity="info" className="package-summary">
                      Package documents: {intakeCase.packageDocuments
                        .map((document) => `${document.fileName} (${document.documentType})`)
                        .join(', ')}
                    </Alert>
                  )}
                  <Box className="extracted-and-source-layout">
                    <Stack spacing={1} mt={1} className="extracted-fields">
                      {Object.entries(intakeCase.extracted || {}).map(([name, field]) => (
                        <Accordion
                          key={name}
                          className={`extracted-field ${highlightedFieldName === name ? 'field-selected' : ''}`}
                          elevation={0}
                        >
                          <AccordionSummary
                            expandIcon={<ExpandMore />}
                            aria-controls={`${name}-content`}
                            id={`${name}-header`}
                            onClick={() => setHighlightedFieldName(name)}
                          >
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" width="100%">
                              <Typography className="field-name">{FIELD_LABELS[name] || name}</Typography>
                              <Typography className="field-value">{formatFieldValue(name, field.value)}</Typography>
                              <Chip label={`${Math.round(field.confidence * 100)}% confidence`} size="small" />
                            </Stack>
                          </AccordionSummary>
                          <AccordionDetails id={`${name}-content`}>
                            <Typography className="field-meta">
                              Source: {field.sourceDoc}
                              {field.sourceFileName ? ` · ${field.sourceFileName}` : ''}
                            </Typography>
                            <Typography className="field-evidence">{field.evidence}</Typography>
                          </AccordionDetails>
                        </Accordion>
                      ))}
                    </Stack>

                    <Paper className="source-viewer-panel" elevation={0}>
                      {highlightedField && sourceViewerUrl ? (
                        <>
                          <Typography variant="h6" fontWeight={700}>
                            Source: {FIELD_LABELS[highlightedFieldName] || highlightedFieldName}
                          </Typography>
                          <Typography className="source-viewer-evidence">
                            Highlighted evidence: {highlightedField.sourceSearchText || highlightedField.evidence}
                          </Typography>
                          <iframe
                            key={sourceViewerUrl}
                            className="source-pdf-frame"
                            title={`PDF source for ${FIELD_LABELS[highlightedFieldName] || highlightedFieldName}`}
                            src={sourceViewerUrl}
                          />
                        </>
                      ) : (
                        <Typography className="source-viewer-empty">
                          Click an extracted field to highlight its source in the PDF.
                        </Typography>
                      )}
                    </Paper>
                  </Box>
                </Box>
                  </>
                )}

                <Paper className="workflow-panel" elevation={0}>
                  <Typography variant="h6" fontWeight={700}>Workflow</Typography>
                  <Typography className="workflow-status">Status: {intakeCase.status}</Typography>
                  {actorRole === 'LoanOfficer' && intakeCase.documentChecklist && (
                    <Alert severity="info">
                      Document checklist: {intakeCase.documentChecklist
                        .map((item) => `${item.label}: ${item.complete ? 'Complete' : 'Missing'}`)
                        .join(' · ')}
                    </Alert>
                  )}
                  {intakeCase.underwriting?.recommendation && (
                    <Alert severity="info">
                      Underwriting recommendation: {intakeCase.underwriting.recommendation}
                      {intakeCase.underwriting.rationale && ` — ${intakeCase.underwriting.rationale}`}
                    </Alert>
                  )}
                  {intakeCase.approvalRecords?.map((record, index) => (
                    <Alert key={`${record.approverName}-${index}`} severity="success">
                      {record.approverName}: {record.decision}
                      {record.comment && ` — ${record.comment}`}
                    </Alert>
                  ))}

                  {actorRole === 'Applicant' && (
                    <Stack spacing={1}>
                      {intakeCase.requestedItems && intakeCase.requestedItems.length > 0 && (
                        <Alert severity="warning">
                          Requested items: {intakeCase.requestedItems.join(', ')}
                        </Alert>
                      )}
                      {intakeCase.status === 'Draft' && (
                        <Button variant="contained" onClick={() => void runWorkflowAction('submit')} disabled={workflowBusy}>
                          Submit
                        </Button>
                      )}
                      {intakeCase.status === 'ReturnedForInfo' && (
                        <Stack direction="row" spacing={1} flexWrap="wrap">
                          <Button variant="outlined" onClick={() => void runWorkflowAction('replyInfo')} disabled={workflowBusy}>
                            Reply to request
                          </Button>
                          <Button variant="contained" onClick={() => void runWorkflowAction('resubmit')} disabled={workflowBusy}>
                            Resubmit
                          </Button>
                        </Stack>
                      )}
                    </Stack>
                  )}

                  {actorRole === 'LoanOfficer' && (
                    <Stack direction="row" spacing={1} flexWrap="wrap">
                      {['Submitted', 'InReview'].includes(intakeCase.status) && (
                        <Button variant="outlined" onClick={() => void runWorkflowAction('requestInfo', {
                          requestedItems: workflowConditions.split(',').map((item) => item.trim()).filter(Boolean),
                        })} disabled={workflowBusy}>
                          Request info
                        </Button>
                      )}
                      {intakeCase.status === 'Submitted' && (
                        <Button variant="contained" onClick={() => void runWorkflowAction('verifyDocuments')} disabled={workflowBusy}>
                          Verify documents
                        </Button>
                      )}
                      {intakeCase.status === 'InReview' && (
                        <Button variant="contained" onClick={() => void runWorkflowAction('forwardToUnderwriting')} disabled={workflowBusy}>
                          Forward to Underwriting
                        </Button>
                      )}
                    </Stack>
                  )}

                  {actorRole === 'Underwriter' && intakeCase.status === 'Underwriting' && (
                    <Stack spacing={1}>
                      <TextField
                        select
                        label="Finding"
                        value={workflowFindingCode}
                        onChange={(event) => setWorkflowFindingCode(event.target.value)}
                        size="small"
                      >
                        {intakeCase.findings?.map((finding) => (
                          <MenuItem key={finding.code} value={finding.code}>{finding.title}</MenuItem>
                        ))}
                      </TextField>
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        <Button
                          variant="outlined"
                          onClick={() => void runWorkflowAction('resolveFinding', { findingCode: workflowFindingCode })}
                          disabled={workflowBusy || !workflowFindingCode}
                        >
                          Resolve finding
                        </Button>
                        <Button
                          variant="outlined"
                          onClick={() => void runWorkflowAction('overrideFinding', { findingCode: workflowFindingCode })}
                          disabled={workflowBusy || !workflowFindingCode}
                        >
                          Override finding
                        </Button>
                      </Stack>
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        <Button variant="contained" onClick={() => void runWorkflowAction('recommendApprove')} disabled={workflowBusy}>
                          Recommend approve
                        </Button>
                        <Button variant="contained" onClick={() => void runWorkflowAction('recommendDecline')} disabled={workflowBusy}>
                          Recommend decline
                        </Button>
                        <Button
                          variant="contained"
                          onClick={() => void runWorkflowAction('recommendApproveWithConditions', {
                            conditions: workflowConditions.split(',').map((item) => item.trim()).filter(Boolean),
                          })}
                          disabled={workflowBusy}
                        >
                          Recommend with conditions
                        </Button>
                      </Stack>
                    </Stack>
                  )}

                  {actorRole === 'Approver' && intakeCase.status === 'PendingApproval' && (
                    <Stack spacing={1}>
                      <FormControlLabel
                        control={<Checkbox checked={signatureConfirmed} onChange={(event) => setSignatureConfirmed(event.target.checked)} />}
                        label="Confirm e-signature"
                      />
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        <Button
                          variant="contained"
                          onClick={() => void runWorkflowAction('approve', { signatureConfirmed })}
                          disabled={workflowBusy || !signatureConfirmed}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="contained"
                          color="error"
                          onClick={() => void runWorkflowAction('reject', { signatureConfirmed })}
                          disabled={workflowBusy || !signatureConfirmed}
                        >
                          Reject
                        </Button>
                        <Button variant="outlined" onClick={() => void runWorkflowAction('sendBackToUnderwriter')} disabled={workflowBusy}>
                          Send back
                        </Button>
                      </Stack>
                    </Stack>
                  )}

                  {actorRole !== 'Admin' && actorRole !== 'Applicant' && (
                    <TextField
                      label="Reason / reply"
                      value={workflowReason}
                      onChange={(event) => setWorkflowReason(event.target.value)}
                      fullWidth
                      size="small"
                    />
                  )}
                  {actorRole === 'LoanOfficer' && (
                    <TextField
                      label="Requested items (comma separated)"
                      value={workflowConditions}
                      onChange={(event) => setWorkflowConditions(event.target.value)}
                      fullWidth
                      size="small"
                    />
                  )}
                  {actorRole === 'Underwriter' && (
                    <TextField
                      label="Conditions (comma separated)"
                      value={workflowConditions}
                      onChange={(event) => setWorkflowConditions(event.target.value)}
                      fullWidth
                      size="small"
                    />
                  )}
                  {actorRole === 'Applicant' && intakeCase.status === 'ReturnedForInfo' && (
                    <TextField
                      label="Reply"
                      value={workflowReason}
                      onChange={(event) => setWorkflowReason(event.target.value)}
                      fullWidth
                      size="small"
                    />
                  )}
                </Paper>

                <Box>
                  <Typography variant="h6" fontWeight={700}>Audit timeline</Typography>
                  <Stack spacing={1} mt={1}>
                    {intakeCase.audit?.map((entry, index) => (
                      <Alert key={`${entry.action}-${index}`} severity="info">
                        <Typography fontWeight={700}>{entry.action}</Typography>
                        <Typography variant="body2">
                          {entry.actorName || entry.actor} · {entry.from || ''} → {entry.to || ''}
                        </Typography>
                        {entry.reason && <Typography variant="body2">{entry.reason}</Typography>}
                      </Alert>
                    ))}
                  </Stack>
                </Box>
              </Stack>
            )}
          </Paper>
        </Box>

        <Paper className="workflow-case-panel" elevation={0} component="section">
          <Typography variant="h5" component="h2" fontWeight={700}>Workflow cases</Typography>
          <Typography className="panel-description">Open a case to view role-specific actions and status.</Typography>
          {intakeCases.length === 0 ? (
            <Typography className="empty-document-list">No cases are available for this role.</Typography>
          ) : (
            <TableContainer className="document-list-table">
              <Table size="small" aria-label="Workflow cases">
                <TableHead>
                  <TableRow>
                    <TableCell>Applicant</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Version</TableCell>
                    <TableCell align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {intakeCases.map((item) => (
                    <TableRow key={item.publicId}>
                      <TableCell>{item.application.fullName}</TableCell>
                      <TableCell>{item.status}</TableCell>
                      <TableCell>{item.version || 1}</TableCell>
                      <TableCell align="right">
                        <Button size="small" onClick={() => void selectCase(item.publicId)}>Open</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>

        {actorRole === 'Admin' && (
          <Paper className="admin-panel" elevation={0} component="section">
            <Typography variant="h5" component="h2" fontWeight={700}>Admin controls</Typography>

            {intakeSettings && (
              <Stack spacing={2} className="admin-settings">
                <Typography variant="h6" fontWeight={700}>Rule thresholds</Typography>
                <TextField
                  label="Income mismatch threshold"
                  type="number"
                  value={intakeSettings.incomeMismatchThreshold}
                  onChange={(event) => setIntakeSettings({
                    ...intakeSettings,
                    incomeMismatchThreshold: Number(event.target.value),
                  })}
                  inputProps={{ min: 0, max: 1, step: 0.01 }}
                  size="small"
                />
                <TextField
                  label="Stale pay period days"
                  type="number"
                  value={intakeSettings.stalePayPeriodDays}
                  onChange={(event) => setIntakeSettings({
                    ...intakeSettings,
                    stalePayPeriodDays: Number(event.target.value),
                  })}
                  inputProps={{ min: 0, step: 1 }}
                  size="small"
                />
                <TextField
                  label="Minimum confidence"
                  type="number"
                  value={intakeSettings.minimumConfidence}
                  onChange={(event) => setIntakeSettings({
                    ...intakeSettings,
                    minimumConfidence: Number(event.target.value),
                  })}
                  inputProps={{ min: 0, max: 1, step: 0.01 }}
                  size="small"
                />
                <TextField
                  label="DTI threshold"
                  type="number"
                  value={intakeSettings.dtiThreshold}
                  onChange={(event) => setIntakeSettings({
                    ...intakeSettings,
                    dtiThreshold: Number(event.target.value),
                  })}
                  inputProps={{ min: 0, max: 1, step: 0.01 }}
                  size="small"
                />
                <TextField
                  label="Annual interest rate"
                  type="number"
                  value={intakeSettings.annualInterestRate}
                  onChange={(event) => setIntakeSettings({
                    ...intakeSettings,
                    annualInterestRate: Number(event.target.value),
                  })}
                  inputProps={{ min: 0, max: 1, step: 0.01 }}
                  size="small"
                />
                <Button variant="contained" onClick={() => void saveAdminSettings()} disabled={workflowBusy}>
                  Save rule thresholds
                </Button>
              </Stack>
            )}

            <Stack spacing={2} className="admin-samples">
              <Typography variant="h6" fontWeight={700}>Sample documents</Typography>
              <TextField
                select
                label="Sample"
                value={adminSampleId}
                onChange={(event) => {
                  const id = event.target.value
                  const sample = adminSamples.find((item) => item.id === id)
                  setAdminSampleId(id)
                  setAdminSampleName(sample?.name || '')
                  setAdminSampleDescription(sample?.description || '')
                }}
                size="small"
              >
                {adminSamples.map((sample) => (
                  <MenuItem key={sample.id} value={sample.id}>{sample.name}</MenuItem>
                ))}
              </TextField>
              <TextField
                label="Name"
                value={adminSampleName}
                onChange={(event) => setAdminSampleName(event.target.value)}
                size="small"
              />
              <TextField
                label="Description"
                value={adminSampleDescription}
                onChange={(event) => setAdminSampleDescription(event.target.value)}
                size="small"
              />
              <Button variant="outlined" onClick={() => void saveAdminSample()} disabled={workflowBusy || !adminSampleId}>
                Save sample document
              </Button>
            </Stack>

            <Box className="admin-audit">
              <Typography variant="h6" fontWeight={700}>Audit log</Typography>
              <Stack spacing={1} mt={1}>
                {adminAudit.map((item) => (
                  <Alert key={item.publicId} severity="info">
                    <Typography fontWeight={700}>{item.publicId}</Typography>
                    {item.audit.map((entry, index) => (
                      <Typography key={`${entry.action}-${index}`} variant="body2">
                        {entry.actorName || entry.actor} · {entry.action} · {entry.from || ''} → {entry.to || ''}
                      </Typography>
                    ))}
                  </Alert>
                ))}
              </Stack>
            </Box>
          </Paper>
        )}

        {actorRole !== 'Applicant' && (
        <Paper className="document-list-panel" elevation={0} component="section">
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
            <Box>
              <Typography variant="h5" component="h2" fontWeight={700}>Document list</Typography>
              <Typography className="panel-description">Saved report versions for completed analyses.</Typography>
            </Box>
            <TextField
              select
              label="Filter by type"
              value={documentFilter}
              onChange={(event) => setDocumentFilter(event.target.value as 'all' | 'report')}
              size="small"
              className="document-filter"
            >
              <MenuItem value="all">All types</MenuItem>
              <MenuItem value="report">Report</MenuItem>
            </TextField>
          </Stack>

          {loadingDocuments ? (
            <Stack direction="row" spacing={1} alignItems="center" className="document-list-loading">
              <CircularProgress size={20} />
              <Typography>Loading documents…</Typography>
            </Stack>
          ) : documents.length === 0 ? (
            <Typography className="empty-document-list">No saved reports yet.</Typography>
          ) : (
            <TableContainer className="document-list-table">
              <Table size="small" aria-label="Saved document list">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Creator</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {documents.map((document) => (
                    <TableRow key={document.publicId}>
                      <TableCell>{document.name}</TableCell>
                      <TableCell>{document.type === 'report' ? 'Report' : document.type}</TableCell>
                      <TableCell>{new Date(document.createdAt).toLocaleString()}</TableCell>
                      <TableCell>{document.creator.name} ({document.creator.role})</TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={1} justifyContent="flex-end">
                          <Button
                            size="small"
                            startIcon={documentActionId === `${document.publicId}-view`
                              ? <CircularProgress size={16} color="inherit" />
                              : <OpenInNew />}
                            onClick={() => void viewDocument(document)}
                            disabled={Boolean(documentActionId)}
                          >
                            View
                          </Button>
                          <Button
                            size="small"
                            startIcon={documentActionId === `${document.publicId}-download`
                              ? <CircularProgress size={16} color="inherit" />
                              : <FileDownload />}
                            onClick={() => void downloadDocument(document)}
                            disabled={Boolean(documentActionId)}
                          >
                            Download
                          </Button>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
        )}

        <Dialog open={documentPickerOpen} onClose={() => setDocumentPickerOpen(false)} fullWidth maxWidth="sm">
          <DialogTitle>Select a document</DialogTitle>
          <DialogContent>
            <Stack spacing={2}>
              {samples.length === 0 ? (
                <Typography>No documents are available in the test library.</Typography>
              ) : (
                samples.map((sample) => (
                  <Paper
                    key={sample.id}
                    className="document-option"
                    elevation={0}
                    onClick={() => setSelectedSampleId(sample.id)}
                  >
                    <Stack direction="row" alignItems="center" spacing={1.5} padding={1.5}>
                      <Radio
                        checked={selectedSampleId === sample.id}
                        onChange={() => setSelectedSampleId(sample.id)}
                        value={sample.id}
                        name="document-select-radio"
                        inputProps={{ 'aria-label': `Select ${sample.name}` }}
                      />
                      <PictureAsPdf className="document-option-icon" />
                      <Box className="document-option-details">
                        <Typography fontWeight={700}>{sample.name}</Typography>
                        <Typography variant="caption">{sample.fixtureUrl?.split('/').pop()}</Typography>
                      </Box>
                      {sample.fixtureUrl && (
                        <Button
                          component="a"
                          href={sample.fixtureUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          variant="text"
                          size="small"
                          startIcon={<Visibility />}
                          className="view-document-button"
                          onClick={(event) => event.stopPropagation()}
                        >
                          View PDF
                        </Button>
                      )}
                    </Stack>
                  </Paper>
                ))
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDocumentPickerOpen(false)} color="inherit">Cancel</Button>
            <Button onClick={selectDocument} disabled={selectingDocument || !selectedSampleId}>
              {selectingDocument ? <CircularProgress size={24} color="inherit" /> : 'Select'}
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Box>
  )
}
