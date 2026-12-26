import { useEffect, useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent } from 'react'
import {
  Add, ArrowBack, DeleteOutline, Download, InsertDriveFile, OpenInNew,
  PictureAsPdf, SaveAlt, UploadFile, Visibility,
} from '@mui/icons-material'
import {
  Alert, AppBar, Box, Button, Card, CardContent, Chip, CircularProgress,
  Container, Dialog, DialogActions, DialogContent, DialogTitle, Divider,
  IconButton, MenuItem, Paper, Stack, Tab, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tabs, TextField, Toolbar, Typography,
} from '@mui/material'
import { useNavigate } from 'react-router-dom'
import {
  analyzeIntake, askIntakeQuestion, createIntakeTemplate, deleteIntakeAnalysis,
  deleteIntakeDocument, deleteIntakeTemplate, downloadIntakeDocument,
  exportIntakeAnalysis, fetchIntakeAnalyses, fetchIntakeAnalysis,
  fetchIntakeDocuments, fetchIntakeSamples, fetchIntakeTemplates,
  fetchIntakeUsage, saveIntakeAnalysis, updateIntakeAnalysis,
} from '../../components/DocumentIntake/api'
import type {
  IntakeAnalysis, IntakeAnswer, IntakeDocumentType, IntakeSample,
  IntakeTemplate, IntakeUsage, SavedIntakeDocument,
} from '../../components/DocumentIntake/types'
import './DocumentIntake.scss'

const DOCUMENT_TYPE_OPTIONS: Array<{ value: 'auto' | IntakeDocumentType; label: string }> = [
  { value: 'auto', label: 'Auto-detect' },
  { value: 'invoice', label: 'Invoice' },
  { value: 'receipt', label: 'Receipt' },
  { value: 'contract', label: 'Contract' },
  { value: 'form', label: 'Form' },
  { value: 'id', label: 'ID document' },
  { value: 'payslip', label: 'Payslip' },
  { value: 'other', label: 'Other' },
]

const RESULT_TABS = ['Summary', 'Fields', 'Tables', 'Full text'] as const
type ResultTab = typeof RESULT_TABS[number]

function textValue(value: unknown) {
  if (value === null || value === undefined) return ''
  return typeof value === 'string' ? value : JSON.stringify(value)
}

function displayDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function displayConfidence(confidence: number | null | undefined) {
  if (confidence === null || confidence === undefined) return 'Not scored'
  return `${Math.round(confidence * 100)}% confidence`
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function openBlob(blob: Blob) {
  const url = URL.createObjectURL(blob)
  window.open(url, '_blank', 'noopener,noreferrer')
  window.setTimeout(() => URL.revokeObjectURL(url), 60000)
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

export default function DocumentIntake() {
  const navigate = useNavigate()
  const [files, setFiles] = useState<File[]>([])
  const [currentFile, setCurrentFile] = useState<File | null>(null)
  const [samples, setSamples] = useState<IntakeSample[]>([])
  const [templates, setTemplates] = useState<IntakeTemplate[]>([])
  const [analyses, setAnalyses] = useState<IntakeAnalysis[]>([])
  const [savedDocuments, setSavedDocuments] = useState<SavedIntakeDocument[]>([])
  const [usage, setUsage] = useState<IntakeUsage | null>(null)
  const [analysis, setAnalysis] = useState<IntakeAnalysis | null>(null)
  const [documentType, setDocumentType] = useState<'auto' | IntakeDocumentType>('auto')
  const [templateId, setTemplateId] = useState('')
  const [fieldsToFind, setFieldsToFind] = useState('')
  const [fieldDrafts, setFieldDrafts] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState<ResultTab>('Summary')
  const [highlightedFieldIndex, setHighlightedFieldIndex] = useState<number | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [busyAction, setBusyAction] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [sampleDialogOpen, setSampleDialogOpen] = useState(false)
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false)
  const [templateName, setTemplateName] = useState('')
  const [templateType, setTemplateType] = useState<IntakeDocumentType>('invoice')
  const [templateFieldsText, setTemplateFieldsText] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<IntakeAnswer | null>(null)
  const [sourceUrls, setSourceUrls] = useState<Record<string, File>>({})
  const [previewUrl, setPreviewUrl] = useState('')

  useEffect(() => {
    if (!currentFile) {
      setPreviewUrl('')
      return
    }
    const url = URL.createObjectURL(currentFile)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [currentFile])

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      fetchIntakeSamples(),
      fetchIntakeAnalyses(),
      fetchIntakeDocuments(),
      fetchIntakeUsage(),
      fetchIntakeTemplates(),
    ]).then(([sampleRows, analysisRows, documentRows, usageRow, templateRows]) => {
      if (!active) return
      setSamples(sampleRows)
      setAnalyses(analysisRows)
      setSavedDocuments(documentRows)
      setUsage(usageRow)
      setTemplates(templateRows)
    }).catch((caught: unknown) => {
      if (active) setError(getErrorMessage(caught, 'Unable to load Document Intake.'))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    fetchIntakeTemplates(documentType === 'auto' ? undefined : documentType)
      .then((rows) => { if (active) setTemplates(rows) })
      .catch((caught: unknown) => {
        if (active) setError(getErrorMessage(caught, 'Unable to load templates.'))
      })
    return () => { active = false }
  }, [documentType])

  useEffect(() => {
    setFieldDrafts(analysis?.fields.map((field) => textValue(field.value)) || [])
    setHighlightedFieldIndex(null)
    setAnswer(null)
  }, [analysis])

  const refreshLists = async () => {
    const [analysisRows, documentRows, usageRow] = await Promise.all([
      fetchIntakeAnalyses(),
      fetchIntakeDocuments(),
      fetchIntakeUsage(),
    ])
    setAnalyses(analysisRows)
    setSavedDocuments(documentRows)
    setUsage(usageRow)
  }

  const handleFiles = (fileList: FileList | File[]) => {
    const fileCount = fileList.length
    const nextFiles = Array.from(fileList).slice(0, 10)
    setFiles(nextFiles)
    setCurrentFile(nextFiles[0] || null)
    setAnalysis(null)
    setError('')
    setNotice(fileCount > 10 ? 'Only the first 10 files were selected.' : '')
  }

  const handleBrowse = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) handleFiles(event.target.files)
    event.target.value = ''
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragActive(false)
    if (event.dataTransfer.files.length > 0) handleFiles(event.dataTransfer.files)
  }

  const chooseSample = async (sample: IntakeSample) => {
    setBusyAction(`sample-${sample.id}`)
    setError('')
    try {
      const response = await fetch(sample.fileUrl)
      if (!response.ok) throw new Error('Unable to open the selected sample.')
      const blob = await response.blob()
      const file = new File([blob], sample.fileName, { type: sample.mediaType })
      handleFiles([file])
      setSampleDialogOpen(false)
      setNotice(`${sample.name} is ready to analyze.`)
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to load the selected sample.'))
    } finally {
      setBusyAction('')
    }
  }

  const viewSample = (sample: IntakeSample) => {
    window.open(sample.fileUrl, '_blank', 'noopener,noreferrer')
  }

  const analyzeFiles = async () => {
    if (files.length === 0) return
    setAnalyzing(true)
    setError('')
    setNotice('')
    try {
      const requestedFields = fieldsToFind.split(',').map((field) => field.trim()).filter(Boolean)
      const results = await analyzeIntake(files, documentType, requestedFields, templateId)
      const filesById = Object.fromEntries(results.map((result, index) => [result.publicId, files[index]]))
      setSourceUrls(filesById)
      setAnalysis(results[0] || null)
      setCurrentFile(files[0] || null)
      setAnalyses((previous) => [...results, ...previous.filter((item) => !results.some((result) => result.publicId === item.publicId))])
      setActiveTab('Summary')
      setNotice(results.length === 1
        ? 'Analysis complete. Review the extracted values before exporting.'
        : `${results.length} documents analyzed. Review each result in the document list.`)
      await refreshLists()
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to analyze the selected document.'))
    } finally {
      setAnalyzing(false)
    }
  }

  const selectAnalysis = async (item: IntakeAnalysis) => {
    setBusyAction(`analysis-${item.publicId}`)
    setError('')
    try {
      const loaded = await fetchIntakeAnalysis(item.publicId)
      setAnalysis(loaded)
      setCurrentFile(sourceUrls[loaded.publicId] || null)
      setDocumentType(loaded.documentType)
      setActiveTab('Summary')
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to open this analysis.'))
    } finally {
      setBusyAction('')
    }
  }

  const confirmField = async (index: number) => {
    if (!analysis) return
    setBusyAction(`field-${index}`)
    setError('')
    try {
      const updated = await updateIntakeAnalysis(
        analysis.publicId,
        analysis.version,
        [{ index, value: fieldDrafts[index] || '' }],
      )
      setAnalysis(updated)
      setAnalyses((previous) => previous.map((item) => item.publicId === updated.publicId ? updated : item))
      setNotice(`${updated.fields[index].label} confirmed.`)
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to confirm this value.'))
    } finally {
      setBusyAction('')
    }
  }

  const changeAnalysisType = async (value: 'auto' | IntakeDocumentType) => {
    if (!analysis) {
      setDocumentType(value)
      setTemplateId('')
      return
    }
    setBusyAction('document-type')
    setError('')
    try {
      const updated = await updateIntakeAnalysis(analysis.publicId, analysis.version, [], value)
      setAnalysis(updated)
      setAnalyses((previous) => previous.map((item) => item.publicId === updated.publicId ? updated : item))
      setDocumentType(updated.documentType)
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to update the document type.'))
    } finally {
      setBusyAction('')
    }
  }

  const askQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!analysis || !question.trim()) return
    setBusyAction('question')
    setError('')
    try {
      setAnswer(await askIntakeQuestion(analysis.publicId, question.trim()))
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to answer this question.'))
    } finally {
      setBusyAction('')
    }
  }

  const exportAnalysis = async (format: 'pdf' | 'json' | 'csv') => {
    if (!analysis) return
    setBusyAction(`export-${format}`)
    setError('')
    try {
      const blob = await exportIntakeAnalysis(analysis.publicId, format)
      downloadBlob(blob, `${analysis.fileName.replace(/\.[^.]+$/, '')}-review.${format}`)
    } catch (caught) {
      setError(getErrorMessage(caught, `Unable to export ${format.toUpperCase()}.`))
    } finally {
      setBusyAction('')
    }
  }

  const saveToList = async () => {
    if (!analysis) return
    setBusyAction('save-report')
    setError('')
    try {
      const saved = await saveIntakeAnalysis(analysis.publicId)
      setSavedDocuments((previous) => [saved, ...previous])
      setNotice(`${saved.name} saved to the document list.`)
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to save this report.'))
    } finally {
      setBusyAction('')
    }
  }

  const openSavedDocument = async (document: SavedIntakeDocument, download = false) => {
    setBusyAction(`document-${document.publicId}`)
    setError('')
    try {
      const blob = await downloadIntakeDocument(document.publicId)
      if (download) downloadBlob(blob, document.name)
      else openBlob(blob)
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to open the saved report.'))
    } finally {
      setBusyAction('')
    }
  }

  const removeSavedDocument = async (document: SavedIntakeDocument) => {
    if (!window.confirm(`Delete ${document.name}? This cannot be undone.`)) return
    setBusyAction(`delete-${document.publicId}`)
    setError('')
    try {
      await deleteIntakeDocument(document.publicId)
      setSavedDocuments((previous) => previous.filter((item) => item.publicId !== document.publicId))
      setNotice('Saved report deleted.')
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to delete this report.'))
    } finally {
      setBusyAction('')
    }
  }

  const removeAnalysis = async (item: IntakeAnalysis) => {
    if (!window.confirm(`Delete the analysis for ${item.fileName} and its saved reports? This cannot be undone.`)) return
    setBusyAction(`delete-analysis-${item.publicId}`)
    setError('')
    try {
      await deleteIntakeAnalysis(item.publicId)
      setAnalyses((previous) => previous.filter((analysisRow) => analysisRow.publicId !== item.publicId))
      setSavedDocuments((previous) => previous.filter((document) => document.analysisId !== item.publicId))
      if (analysis?.publicId === item.publicId) {
        setAnalysis(null)
        setCurrentFile(null)
      }
      setNotice('Analysis and its saved reports deleted.')
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to delete this analysis.'))
    } finally {
      setBusyAction('')
    }
  }

  const saveTemplate = async () => {
    const requestedFields = templateFieldsText.split(',').map((field) => field.trim()).filter(Boolean)
    setBusyAction('save-template')
    setError('')
    try {
      const template = await createIntakeTemplate(templateName, templateType, requestedFields)
      setTemplates((previous) => [...previous, template].sort((left, right) => left.name.localeCompare(right.name)))
      setTemplateId(template._id)
      setDocumentType(template.documentType)
      setFieldsToFind(template.fields.join(', '))
      setTemplateDialogOpen(false)
      setTemplateName('')
      setNotice('Reusable field template created.')
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to save this template.'))
    } finally {
      setBusyAction('')
    }
  }

  const removeTemplate = async (template: IntakeTemplate) => {
    if (!window.confirm(`Delete the "${template.name}" template?`)) return
    setBusyAction(`delete-template-${template._id}`)
    setError('')
    try {
      await deleteIntakeTemplate(template._id)
      setTemplates((previous) => previous.filter((item) => item._id !== template._id))
      if (templateId === template._id) setTemplateId('')
      setNotice('Template deleted.')
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to delete this template.'))
    } finally {
      setBusyAction('')
    }
  }

  const highlightedField = analysis && highlightedFieldIndex !== null
    ? analysis.fields[highlightedFieldIndex]
    : null
  const hasPendingFieldEdits = Boolean(analysis?.fields.some(
    (field, index) => fieldDrafts[index] !== textValue(field.value),
  ))
  const highlightedPage = highlightedField?.sourcePage
    ? analysis?.pages.find((page) => page.pageNumber === highlightedField.sourcePage)
    : null
  const fileKind = currentFile?.type || ''
  const isPdf = fileKind === 'application/pdf' || currentFile?.name.toLowerCase().endsWith('.pdf')
  const isImage = fileKind.startsWith('image/')

  return (
    <Box className="document-intake-page">
      <AppBar position="static" elevation={0} className="document-intake-navbar">
        <Toolbar>
          <IconButton aria-label="Back" onClick={() => navigate(-1)}>
            <ArrowBack />
          </IconButton>
          <Box className="document-intake-brand-mark">
            <InsertDriveFile fontSize="small" />
          </Box>
          <Typography variant="h6" component="div" className="document-intake-title">
            Document Intake
          </Typography>
          <Button className="back-button" variant="outlined" onClick={() => navigate('/')}>
            Back to Home
          </Button>
        </Toolbar>
      </AppBar>

      <Container className="document-intake-content">
        <Box className="document-intake-hero">
          <Stack className="document-intake-heading" direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }}>
            <Box className="hero-copy">
              <Typography className="hero-eyebrow">DOCUMENT INTAKE WORKSPACE</Typography>
              <Typography variant="h4" component="h1">Make every document easier to understand.</Typography>
              <Typography className="panel-description">
                Extract the details that matter, then review every result against its source.
              </Typography>
              <Stack className="hero-actions" direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                <Button component="a" href="#document-upload" variant="contained">
                  Start with a document
                </Button>
                <Button variant="outlined" onClick={() => setSampleDialogOpen(true)} disabled={loading}>
                  Explore sample files
                </Button>
              </Stack>
              <Chip label="Local extraction · Demo tenant" variant="outlined" />
            </Box>
            <Box className="hero-visual" aria-hidden="true">
              <Paper className="hero-document-card" elevation={0}>
                <Stack className="hero-card-top" direction="row" alignItems="center" spacing={1.5}>
                  <Box className="hero-file-icon"><InsertDriveFile /></Box>
                  <Box>
                    <Typography className="hero-kicker">DOCUMENT PREVIEW</Typography>
                    <Typography className="hero-doc-title">Verified details</Typography>
                  </Box>
                  <Chip label="READY" size="small" />
                </Stack>
                <Divider className="hero-card-divider" />
                <Stack className="hero-preview-rows" spacing={1.75}>
                  <Box className="hero-preview-row"><span>Document type</span><i className="hero-preview-value short" /></Box>
                  <Box className="hero-preview-row"><span>Key information</span><i className="hero-preview-value" /></Box>
                  <Box className="hero-preview-row"><span>Source evidence</span><i className="hero-preview-value medium" /></Box>
                </Stack>
                <Box className="hero-source-note"><span /> Every result stays connected to its source</Box>
              </Paper>
              <Paper className="hero-format-card" elevation={0}>
                <PictureAsPdf />
                <span>PDF · DOCX · Images</span>
              </Paper>
            </Box>
          </Stack>
        </Box>

        {error && <Alert severity="error" className="intake-message" onClose={() => setError('')}>{error}</Alert>}
        {notice && <Alert severity="success" className="intake-message" onClose={() => setNotice('')}>{notice}</Alert>}

        <Box className="intake-grid">
          <Paper className="intake-panel" id="document-upload">
            <Typography variant="h5" component="h2">Upload a document</Typography>
            <Typography className="panel-description">
              Upload one file or a batch. Files are processed in memory; extracted results are retained for {usage?.retentionDays ?? 30} days.
            </Typography>

            <Box
              className={`drop-zone${dragActive ? ' drop-zone-active' : ''}`}
              onDragEnter={(event) => { event.preventDefault(); setDragActive(true) }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => { event.preventDefault(); setDragActive(false) }}
              onDrop={handleDrop}
            >
              <UploadFile fontSize="large" />
              <Typography variant="subtitle1">Drag and drop files here</Typography>
              <Typography className="muted-text">PDF, PNG, JPG, or DOCX · Up to 5 MB each · 50 PDF pages</Typography>
              <Button component="label" variant="outlined">
                Browse files
                <input
                  hidden
                  multiple
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.docx,application/pdf,image/png,image/jpeg,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleBrowse}
                />
              </Button>
              <Button variant="text" onClick={() => setSampleDialogOpen(true)} disabled={loading}>
                Choose a sample
              </Button>
            </Box>

            {files.length > 0 && (
              <Stack className="selected-files" spacing={1}>
                <Typography variant="subtitle2">{files.length} selected {files.length === 1 ? 'file' : 'files'}</Typography>
                {files.map((file, index) => (
                  <Stack key={`${file.name}-${index}`} className="selected-file" direction="row" spacing={1} alignItems="center">
                    <InsertDriveFile fontSize="small" />
                    <Typography noWrap>{file.name}</Typography>
                    <Typography className="muted-text">{(file.size / 1024 / 1024).toFixed(2)} MB</Typography>
                  </Stack>
                ))}
              </Stack>
            )}

            <Stack spacing={2} className="upload-options">
              <TextField
                select
                label="Document type"
                value={documentType}
                onChange={(event) => {
                  setDocumentType(event.target.value as 'auto' | IntakeDocumentType)
                  setTemplateId('')
                }}
                fullWidth
              >
                {DOCUMENT_TYPE_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Reusable field template"
                value={templateId}
                onChange={(event) => {
                  const selected = templates.find((template) => template._id === event.target.value)
                  setTemplateId(event.target.value)
                  if (selected) {
                    setDocumentType(selected.documentType)
                    setFieldsToFind(selected.fields.join(', '))
                  }
                }}
                fullWidth
              >
                <MenuItem value="">No template</MenuItem>
                {templates.map((template) => (
                  <MenuItem key={template._id} value={template._id}>
                    {template.name} · {template.documentType}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Fields to find (optional)"
                placeholder="Invoice number, due date, total"
                value={fieldsToFind}
                onChange={(event) => setFieldsToFind(event.target.value)}
                helperText="Separate field names with commas. Missing values stay missing."
                fullWidth
              />
              <Stack direction="row" spacing={1} flexWrap="wrap">
                <Button
                  variant="outlined"
                  startIcon={<Add />}
                  onClick={() => {
                    setTemplateType(documentType === 'auto' ? 'invoice' : documentType)
                    setTemplateFieldsText(fieldsToFind)
                    setTemplateDialogOpen(true)
                  }}
                >
                  Save as template
                </Button>
                <Button
                  variant="contained"
                  startIcon={analyzing ? <CircularProgress size={18} color="inherit" /> : <UploadFile />}
                  disabled={files.length === 0 || analyzing}
                  onClick={() => void analyzeFiles()}
                >
                  {analyzing ? 'Analyzing…' : 'Analyze'}
                </Button>
              </Stack>
            </Stack>

            <Divider className="panel-divider" />
            <Stack className="usage-summary" direction="row" justifyContent="space-between" spacing={2}>
              <Box>
                <Typography variant="caption">This month</Typography>
                <Typography variant="subtitle2">{usage?.pagesProcessed ?? 0} pages · {usage?.documentsProcessed ?? 0} documents</Typography>
              </Box>
              <Box textAlign="right">
                <Typography variant="caption">Retention</Typography>
                <Typography variant="subtitle2">{usage?.retentionDays ?? 30} days</Typography>
              </Box>
            </Stack>
          </Paper>

          <Paper className="intake-panel results-panel">
            <Stack className="results-heading" direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1}>
              <Box>
                <Typography variant="h5" component="h2">Review results</Typography>
                <Typography className="panel-description">Check each value against its source before exporting.</Typography>
              </Box>
              {analysis && (
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip label={`${analysis.pageCount ?? '—'} pages`} size="small" />
                  <TextField
                    select
                    size="small"
                    label="Type"
                    value={analysis.documentType}
                    disabled={busyAction === 'document-type'}
                    onChange={(event) => void changeAnalysisType(event.target.value as 'auto' | IntakeDocumentType)}
                  >
                    {DOCUMENT_TYPE_OPTIONS.filter((option) => option.value !== 'auto').map((option) => (
                      <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                    ))}
                  </TextField>
                </Stack>
              )}
            </Stack>

            {!analysis ? (
              <Box className="empty-result">
                {loading ? <CircularProgress /> : <><InsertDriveFile /><Typography variant="h6">Your results will appear here</Typography><Typography>Choose a file or sample, then analyze it.</Typography></>}
              </Box>
            ) : (
              <>
                <Stack className="analysis-meta" direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                  <Box>
                    <Typography variant="subtitle1" className="analysis-filename">{analysis.fileName}</Typography>
                    <Typography className="muted-text">
                      Detected {analysis.detectedDocumentType} · {analysis.fields.length} fields · {analysis.tables.length} tables
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    <Button size="small" startIcon={<SaveAlt />} onClick={() => void saveToList()} disabled={hasPendingFieldEdits || busyAction === 'save-report'}>
                      Save report
                    </Button>
                    <Button size="small" startIcon={<PictureAsPdf />} onClick={() => void exportAnalysis('pdf')} disabled={hasPendingFieldEdits || busyAction === 'export-pdf'}>PDF</Button>
                    <Button size="small" onClick={() => void exportAnalysis('json')} disabled={hasPendingFieldEdits || busyAction === 'export-json'}>JSON</Button>
                    <Button size="small" onClick={() => void exportAnalysis('csv')} disabled={hasPendingFieldEdits || busyAction === 'export-csv'}>CSV</Button>
                  </Stack>
                </Stack>
                {hasPendingFieldEdits && (
                  <Alert severity="warning" className="pending-review-alert">
                    Confirm edited field values before exporting or saving a report.
                  </Alert>
                )}

                <Tabs
                  value={activeTab}
                  onChange={(_event, value: ResultTab) => setActiveTab(value)}
                  variant="scrollable"
                  allowScrollButtonsMobile
                  className="result-tabs"
                >
                  {RESULT_TABS.map((tab) => <Tab key={tab} label={tab} value={tab} />)}
                </Tabs>

                <Box className="result-content">
                  {activeTab === 'Summary' && (
                    <Stack spacing={2}>
                      <Box className="summary-grid">
                        <Card className="summary-card"><CardContent><Typography variant="caption">Document type</Typography><Typography variant="h6">{analysis.documentType}</Typography><Typography className="muted-text">{displayConfidence(analysis.documentTypeConfidence)}</Typography></CardContent></Card>
                        <Card className="summary-card"><CardContent><Typography variant="caption">Extracted fields</Typography><Typography variant="h6">{analysis.fields.length}</Typography><Typography className="muted-text">{analysis.fields.filter((field) => field.value !== null && field.value !== '').length} values found</Typography></CardContent></Card>
                        <Card className="summary-card"><CardContent><Typography variant="caption">Source pages</Typography><Typography variant="h6">{analysis.pageCount ?? 'Unavailable'}</Typography><Typography className="muted-text">{analysis.pages.some((page) => page.extractionMode === 'ocr') ? 'OCR used for scanned content' : 'Text extraction'}</Typography></CardContent></Card>
                      </Box>
                      <Paper className="summary-excerpt">
                        <Typography variant="subtitle2">Document text preview</Typography>
                        <Typography className="full-text-preview">{analysis.fullText.slice(0, 1200) || 'No readable text was found.'}</Typography>
                        {analysis.fullText.length > 1200 && <Typography className="muted-text">Preview truncated. Open Full text to review all extracted content.</Typography>}
                      </Paper>
                    </Stack>
                  )}

                  {activeTab === 'Fields' && (
                    <Box className="field-source-layout">
                      <Stack spacing={1.5} className="field-list">
                        {analysis.fields.length === 0 && <Typography className="muted-text">No key-value fields were detected. Add fields to find and analyze again.</Typography>}
                        {analysis.fields.map((field, index) => (
                          <Card
                            key={`${field.label}-${index}`}
                            className={`field-card${highlightedFieldIndex === index ? ' field-selected' : ''}`}
                            onClick={() => setHighlightedFieldIndex(index)}
                          >
                            <CardContent>
                              <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                                <Typography variant="subtitle2">{field.label}</Typography>
                                <Chip
                                  size="small"
                                  label={field.confirmed ? 'Confirmed' : displayConfidence(field.confidence)}
                                  color={field.confirmed ? 'success' : field.confidence !== null && field.confidence < 0.75 ? 'warning' : 'default'}
                                />
                              </Stack>
                              <TextField
                                className="field-edit"
                                value={fieldDrafts[index] ?? ''}
                                onClick={(event) => event.stopPropagation()}
                                onChange={(event) => setFieldDrafts((previous) => previous.map((value, fieldIndex) => fieldIndex === index ? event.target.value : value))}
                                fullWidth
                                size="small"
                                label={field.value === null ? 'Missing value' : 'Value'}
                              />
                              {field.originalValue !== null && textValue(field.originalValue) !== textValue(field.value) && (
                                <Typography className="field-original">Original: {textValue(field.originalValue)}</Typography>
                              )}
                              <Typography className="field-source">
                                {field.sourcePage ? `Page ${field.sourcePage}` : 'Page unavailable'}
                                {field.sourceText ? ` · ${field.sourceText}` : ' · No source text found'}
                              </Typography>
                              <Button
                                size="small"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  void confirmField(index)
                                }}
                                disabled={busyAction === `field-${index}` || (field.confirmed && fieldDrafts[index] === textValue(field.value))}
                              >
                                {field.confirmed ? 'Update confirmation' : 'Confirm value'}
                              </Button>
                            </CardContent>
                          </Card>
                        ))}
                      </Stack>
                      <Paper className="source-viewer-panel">
                        <Typography variant="subtitle2">Source evidence</Typography>
                        {highlightedField ? (
                          <>
                            <Typography className="source-viewer-evidence">
                              {highlightedField.sourcePage ? `Page ${highlightedField.sourcePage}` : 'Page unavailable'}
                              {highlightedField.sourceText ? ' · Matching source text:' : ' · No matching source text was detected.'}
                            </Typography>
                            {highlightedField.sourceText && (
                              <Typography className="highlighted-source-text">
                                <mark>{highlightedField.sourceText}</mark>
                              </Typography>
                            )}
                            {previewUrl && isPdf && (
                              <iframe
                                className="source-preview"
                                title={`${analysis.fileName} source preview`}
                                src={`${previewUrl}#page=${highlightedField.sourcePage || 1}&search=${encodeURIComponent(highlightedField.sourceText || '')}`}
                              />
                            )}
                            {previewUrl && isImage && (
                              <img className="source-image" src={previewUrl} alt={`Source document ${analysis.fileName}`} />
                            )}
                            {(!previewUrl || (!isPdf && !isImage)) && (
                              <Box className="source-text-preview">
                                <Typography variant="caption">Saved source excerpt</Typography>
                                <Typography>{highlightedPage?.text || highlightedField.sourceText || 'Source content is not available for this saved analysis.'}</Typography>
                              </Box>
                            )}
                          </>
                        ) : (
                          <Box className="source-viewer-empty">Select a field to see its page and evidence.</Box>
                        )}
                      </Paper>
                    </Box>
                  )}

                  {activeTab === 'Tables' && (
                    <Stack spacing={2}>
                      {analysis.tables.length === 0 && <Typography className="muted-text">No tables were detected in this document.</Typography>}
                      {analysis.tables.map((table, tableIndex) => (
                        <Paper className="table-result" key={`table-${tableIndex}`}>
                          <Stack direction="row" justifyContent="space-between" className="table-caption">
                            <Typography variant="subtitle2">Table {tableIndex + 1}</Typography>
                            <Typography className="muted-text">{table.pageNumber ? `Page ${table.pageNumber}` : 'Page unavailable'}</Typography>
                          </Stack>
                          <TableContainer>
                            <Table size="small">
                              <TableHead><TableRow>{table.headers.map((header, index) => <TableCell key={`${header}-${index}`}>{header}</TableCell>)}</TableRow></TableHead>
                              <TableBody>{table.rows.map((row, rowIndex) => <TableRow key={`row-${rowIndex}`}>{row.map((cell, index) => <TableCell key={`cell-${rowIndex}-${index}`}>{cell}</TableCell>)}</TableRow>)}</TableBody>
                            </Table>
                          </TableContainer>
                        </Paper>
                      ))}
                    </Stack>
                  )}

                  {activeTab === 'Full text' && (
                    <Stack spacing={1.5} className="full-text-pages">
                      {analysis.pages.map((page, index) => (
                        <Paper className="text-page" key={`page-${page.pageNumber ?? index}`}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Typography variant="subtitle2">{page.pageNumber ? `Page ${page.pageNumber}` : 'Page unavailable'}</Typography>
                            <Chip size="small" label={page.extractionMode === 'ocr' ? 'OCR' : 'Text'} />
                          </Stack>
                          <Typography component="pre">{page.text || 'No readable text found on this page.'}</Typography>
                        </Paper>
                      ))}
                    </Stack>
                  )}
                </Box>

                <Paper className="ask-document">
                  <Typography variant="subtitle1">Ask this document</Typography>
                  <Typography className="muted-text">Answers quote matching source text. If no evidence is found, the answer says so.</Typography>
                  <Box component="form" onSubmit={(event) => void askQuestion(event)} className="question-form">
                    <TextField
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                      label="Ask a question"
                      placeholder="What is the invoice number?"
                      size="small"
                      fullWidth
                      inputProps={{ maxLength: 500 }}
                    />
                    <Button type="submit" variant="outlined" disabled={!question.trim() || busyAction === 'question'}>
                      {busyAction === 'question' ? <CircularProgress size={18} /> : 'Ask'}
                    </Button>
                  </Box>
                  {answer && (
                    <Alert severity={answer.citation ? 'info' : 'warning'} className="question-answer">
                      <Typography>{answer.answer}</Typography>
                      {answer.citation && (
                        <Typography variant="caption">
                          {'page' in answer.citation ? `Source: page ${answer.citation.page}` : answer.citation.location}
                        </Typography>
                      )}
                    </Alert>
                  )}
                </Paper>
              </>
            )}
          </Paper>
        </Box>

        <Paper className="document-list-panel">
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={1}>
            <Box>
              <Typography variant="h5" component="h2">Recent analyses</Typography>
              <Typography className="panel-description">Open a saved analysis or delete its data and reports.</Typography>
            </Box>
          </Stack>
          {analyses.length === 0 ? (
            <Typography className="muted-text">Analyzed documents will appear here until their retention period expires.</Typography>
          ) : (
            <Stack spacing={1}>
              {analyses.map((item) => (
                <Stack key={item.publicId} className="list-row" direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" gap={1}>
                  <Box>
                    <Typography variant="subtitle2">{item.fileName}</Typography>
                    <Typography className="muted-text">{item.documentType} · {item.fields.length} fields · {displayDate(item.createdAt)}</Typography>
                  </Box>
                  <Stack direction="row">
                    <Button size="small" onClick={() => void selectAnalysis(item)} disabled={busyAction === `analysis-${item.publicId}`}>Open</Button>
                    <IconButton aria-label={`Delete ${item.fileName}`} onClick={() => void removeAnalysis(item)} disabled={busyAction === `delete-analysis-${item.publicId}`}><DeleteOutline /></IconButton>
                  </Stack>
                </Stack>
              ))}
            </Stack>
          )}
        </Paper>

        <Paper className="document-list-panel saved-list-panel">
          <Typography variant="h5" component="h2">Saved reports</Typography>
          <Typography className="panel-description">Each save creates a new version. Reports are deleted after the configured retention period.</Typography>
          {savedDocuments.length === 0 ? (
            <Typography className="muted-text">No reviewed reports have been saved yet.</Typography>
          ) : (
            <Stack spacing={1}>
              {savedDocuments.map((document) => (
                <Stack key={document.publicId} className="list-row" direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" gap={1}>
                  <Box>
                    <Typography variant="subtitle2">{document.name}</Typography>
                    <Typography className="muted-text">Version {document.version} · {document.format.toUpperCase()} · {displayDate(document.createdAt)}</Typography>
                  </Box>
                  <Stack direction="row">
                    <Button size="small" startIcon={<Visibility />} onClick={() => void openSavedDocument(document)} disabled={busyAction === `document-${document.publicId}`}>View</Button>
                    <Button size="small" startIcon={<Download />} onClick={() => void openSavedDocument(document, true)} disabled={busyAction === `document-${document.publicId}`}>Download</Button>
                    <IconButton aria-label={`Delete ${document.name}`} onClick={() => void removeSavedDocument(document)} disabled={busyAction === `delete-${document.publicId}`}><DeleteOutline /></IconButton>
                  </Stack>
                </Stack>
              ))}
            </Stack>
          )}
        </Paper>

        <Paper className="document-list-panel template-list-panel">
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Box>
              <Typography variant="h5" component="h2">Reusable templates</Typography>
              <Typography className="panel-description">Save field lists for repeat document types.</Typography>
            </Box>
            <Button startIcon={<Add />} onClick={() => {
              setTemplateType(documentType === 'auto' ? 'invoice' : documentType)
              setTemplateFieldsText(fieldsToFind)
              setTemplateDialogOpen(true)
            }}>New template</Button>
          </Stack>
          {templates.length === 0 ? (
            <Typography className="muted-text">Create a template to reuse the same fields on later uploads.</Typography>
          ) : (
            <Stack spacing={1}>
              {templates.map((template) => (
                <Stack key={template._id} className="list-row" direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={1}>
                  <Box>
                    <Typography variant="subtitle2">{template.name} <Chip size="small" label={template.documentType} /></Typography>
                    <Typography className="muted-text">{template.fields.join(', ')}</Typography>
                  </Box>
                  <Stack direction="row">
                    <Button size="small" onClick={() => {
                      setTemplateId(template._id)
                      setDocumentType(template.documentType)
                      setFieldsToFind(template.fields.join(', '))
                    }}>Use</Button>
                    <IconButton aria-label={`Delete ${template.name}`} onClick={() => void removeTemplate(template)} disabled={busyAction === `delete-template-${template._id}`}><DeleteOutline /></IconButton>
                  </Stack>
                </Stack>
              ))}
            </Stack>
          )}
        </Paper>
      </Container>

      <Dialog open={sampleDialogOpen} onClose={() => setSampleDialogOpen(false)} maxWidth="sm" fullWidth className="intake-dialog">
        <DialogTitle>Choose a sample document</DialogTitle>
        <DialogContent>
          <Stack spacing={1}>
            {samples.map((sample) => (
              <Paper className="sample-row" key={sample.id}>
                <Box>
                  <Typography variant="subtitle1">{sample.name}</Typography>
                  <Typography className="muted-text">{sample.description}</Typography>
                </Box>
                <Stack direction="row">
                  <Button size="small" startIcon={<OpenInNew />} onClick={() => viewSample(sample)}>View {sample.mediaType === 'application/pdf' ? 'PDF' : 'image'}</Button>
                  <Button size="small" startIcon={<UploadFile />} onClick={() => void chooseSample(sample)} disabled={busyAction === `sample-${sample.id}`}>Choose</Button>
                </Stack>
              </Paper>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setSampleDialogOpen(false)}>Close</Button></DialogActions>
      </Dialog>

      <Dialog open={templateDialogOpen} onClose={() => setTemplateDialogOpen(false)} maxWidth="sm" fullWidth className="intake-dialog">
        <DialogTitle>Save a reusable template</DialogTitle>
        <DialogContent>
          <Stack spacing={2} className="template-form">
            <TextField label="Template name" value={templateName} onChange={(event) => setTemplateName(event.target.value)} inputProps={{ maxLength: 80 }} fullWidth />
            <TextField select label="Document type" value={templateType} onChange={(event) => setTemplateType(event.target.value as IntakeDocumentType)} fullWidth>
              {DOCUMENT_TYPE_OPTIONS.filter((option) => option.value !== 'auto').map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
            </TextField>
            <TextField label="Fields to find" value={templateFieldsText} onChange={(event) => setTemplateFieldsText(event.target.value)} helperText="Separate field names with commas." fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTemplateDialogOpen(false)}>Cancel</Button>
          <Button onClick={() => void saveTemplate()} disabled={!templateName.trim() || !templateFieldsText.trim() || busyAction === 'save-template'}>
            {busyAction === 'save-template' ? <CircularProgress size={18} /> : 'Save template'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
