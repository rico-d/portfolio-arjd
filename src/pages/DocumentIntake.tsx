import { useEffect, useState } from 'react'
import { ArrowBack, Description, Refresh, UploadFile, Visibility } from '@mui/icons-material'
import {
  Alert, AppBar, Box, Button, CircularProgress, Container, Dialog,
  DialogActions, DialogContent, DialogTitle, IconButton, Paper, Radio,
  Stack, TextField, Toolbar, Typography,
} from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { analyzeIntake, fetchIntakeSamples } from '../components/intake/api'
import type { IntakeApplication, IntakeCase, IntakeSample } from '../components/intake/types'
import './DocumentIntake.scss'
import { PictureAsPdf } from '@mui/icons-material'

const initialApplication: IntakeApplication = {
  fullName: 'Avery Applicant',
  employer: 'Northstar Labs',
  declaredMonthlyIncome: 8000,
  declaredMonthlyDebtPayments: 900,
  requestedAmount: 25000,
  termMonths: 36,
}

export default function DocumentIntake() {
  const navigate = useNavigate()
  const [application, setApplication] = useState<IntakeApplication>(initialApplication)
  const [samples, setSamples] = useState<IntakeSample[]>([])
  const [documentFile, setDocumentFile] = useState<File | null>(null)
  const [documentPickerOpen, setDocumentPickerOpen] = useState(false)
  const [selectedSampleId, setSelectedSampleId] = useState<string>('')
  const [selectingDocument, setSelectingDocument] = useState(false)
  const [loadingSamples, setLoadingSamples] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const [intakeCase, setIntakeCase] = useState<IntakeCase | null>(null)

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

  const updateApplication = (field: keyof IntakeApplication, value: string) => {
    const numericFields: Array<keyof IntakeApplication> = ['declaredMonthlyIncome', 'declaredMonthlyDebtPayments', 'requestedAmount', 'termMonths']
    setApplication((current) => ({
      ...current,
      [field]: numericFields.includes(field) ? Number(value) : value,
    }))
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
      setDocumentPickerOpen(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to select the document')
    } finally {
      setSelectingDocument(false)
    }
  }

  const runAnalysis = async () => {
    if (!documentFile) {
      setError('Choose a document to analyze')
      return
    }

    setAnalyzing(true)
    setError('')
    try {
      setIntakeCase(await analyzeIntake(application, documentFile))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to analyze the document')
    } finally {
      setAnalyzing(false)
    }
  }

  const retry = () => {
    if (documentFile) void runAnalysis()
    else void loadSamples()
  }

  return (
    <Box className="document-intake-page">
      <AppBar position="sticky" className="document-intake-navbar" elevation={0}>
        <Toolbar>
          <IconButton aria-label="Back to home" onClick={() => navigate('/')}><ArrowBack /></IconButton>
          <Typography variant="h6" fontWeight={700}>Document Intake</Typography>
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
              <TextField label="Full name" value={application.fullName} onChange={(event) => updateApplication('fullName', event.target.value)} required />
              <TextField label="Employer" value={application.employer} onChange={(event) => updateApplication('employer', event.target.value)} required />
              <TextField label="Declared monthly income" type="number" value={application.declaredMonthlyIncome} onChange={(event) => updateApplication('declaredMonthlyIncome', event.target.value)} required />
              <TextField label="Declared monthly debt payments" type="number" value={application.declaredMonthlyDebtPayments} onChange={(event) => updateApplication('declaredMonthlyDebtPayments', event.target.value)} required />
              <TextField label="Requested amount" type="number" value={application.requestedAmount} onChange={(event) => updateApplication('requestedAmount', event.target.value)} required />
              <TextField label="Term in months" type="number" value={application.termMonths} onChange={(event) => updateApplication('termMonths', event.target.value)} required />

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

              <Button
                variant="contained"
                size="large"
                startIcon={analyzing ? <CircularProgress size={18} color="inherit" /> : <Description />}
                onClick={() => void runAnalysis()}
                disabled={analyzing || loadingSamples || !documentFile}
              >
                {analyzing ? 'Analyzing…' : 'Analyze'}
              </Button>
            </Stack>
          </Paper>

          <Paper className="intake-panel" elevation={0} component="section">
            <Typography variant="h5" component="h2" fontWeight={700}>Analysis result</Typography>
            {!intakeCase ? (
              <Typography className="empty-result">Choose a document and analyze the application.</Typography>
            ) : (
              <Stack spacing={1.5} className="extracted-list">
                {Object.entries(intakeCase.extracted).map(([name, field]) => (
                  <Paper key={name} className="extracted-field" elevation={0}>
                    <Typography className="field-name">{name}</Typography>
                    <Typography className="field-value">{field.value === null ? 'Missing' : String(field.value)}</Typography>
                    <Typography className="field-meta">Source: {field.sourceDoc} · Confidence: {Math.round(field.confidence * 100)}%</Typography>
                    <Typography className="field-evidence">{field.evidence}</Typography>
                  </Paper>
                ))}
              </Stack>
            )}
          </Paper>
        </Box>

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
                        <Typography variant="caption">
                          {sample.fixtureUrl?.split('/').pop()}
                        </Typography>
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
