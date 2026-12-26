import { useEffect, useState } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, LinearProgress, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useSearchParams } from 'react-router-dom'
import type { Lesson, Question, QuestionRequest, WorkbookLine, WorkbookProgress } from '../types'
import type { MathTutorService } from '../services/MathTutorService'
import AdaptivePractice from './AdaptivePractice'
import QuestionWorkspace from './QuestionWorkspace'
import './Workbook.scss'

const PRACTICE: readonly QuestionRequest[] = [
  { subtopicId: 'two-step', difficulty: 'easy', seed: 0 },
  { subtopicId: 'one-step', difficulty: 'easy', seed: 1 },
  { subtopicId: 'brackets', difficulty: 'easy', seed: 2 },
  { subtopicId: 'both-sides', difficulty: 'easy', seed: 3 },
  { subtopicId: 'two-step', difficulty: 'medium', seed: 4 },
]

interface WorkbookData {
  questions: Question[]
  lessons: Lesson[]
  progress: WorkbookProgress
}

export default function Workbook({ service, onProgressChange }: { service: MathTutorService; onProgressChange?: (progress: WorkbookProgress, warning?: string) => void }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const mode = searchParams.get('mode') === 'adaptive' ? 'adaptive' : 'custom'
  return (
    <section className="math-workbook" aria-label="Student workbook">
      <Stack spacing={2}>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={mode}
          aria-label="Practice mode"
          onChange={(_event, nextMode: 'custom' | 'adaptive' | null) => {
            if (!nextMode) return
            const next = new URLSearchParams(searchParams)
            next.set('view', 'workbook')
            next.set('mode', nextMode)
            next.delete('question')
            next.delete('topic')
            next.delete('session')
            setSearchParams(next)
          }}
        >
          <ToggleButton value="custom">Sample practice</ToggleButton>
          <ToggleButton value="adaptive">Adaptive practice</ToggleButton>
        </ToggleButtonGroup>
        {mode === 'adaptive' ? <AdaptivePractice service={service} onProgressChange={onProgressChange} /> : <FixedWorkbook service={service} onProgressChange={onProgressChange} />}
      </Stack>
    </section>
  )
}

function FixedWorkbook({ service, onProgressChange }: { service: MathTutorService; onProgressChange?: (progress: WorkbookProgress, warning?: string) => void }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [data, setData] = useState<WorkbookData | null>(null)
  const [warning, setWarning] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const [showBar, setShowBar] = useState(true)
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetCount, setResetCount] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([
      Promise.all(PRACTICE.map((request) => service.getQuestion(request))),
      Promise.all(PRACTICE.map((request) => service.getLesson(request.subtopicId))),
      service.loadProgress(),
    ]).then(([questions, lessons, saved]) => {
      if (!active) return
      setData({ questions, lessons, progress: saved.progress })
      setWarning(saved.warning ?? '')
      setError('')
    }).catch((reason: unknown) => {
      if (!active) return
      setError(reason instanceof Error ? reason.message : 'Could not load the workbook.')
    })
    return () => { active = false }
  }, [service, reload])

  const rawQuestion = searchParams.get('question')
  const validQuestion = rawQuestion === null || (/^[1-5]$/.test(rawQuestion))
  const questionIndex = validQuestion && rawQuestion !== null ? Number(rawQuestion) - 1 : 0

  const selectQuestion = (index: number) => {
    const next = new URLSearchParams(searchParams)
    next.set('view', 'workbook')
    next.set('question', String(index + 1))
    setSearchParams(next)
  }

  if (error && !data) {
    return (
      <div>
        <Alert severity="error">{error}</Alert>
        <Button onClick={() => { setError(''); setReload((value) => value + 1) }}>Retry loading workbook</Button>
      </div>
    )
  }
  if (!data) return <div>Loading workbook...</div>

  const question = data.questions[questionIndex]
  const lesson = data.lessons[questionIndex]
  const lines = data.progress.questions[question.id] ?? []
  const completedCount = data.questions.filter((item) =>
    (data.progress.questions[item.id] ?? []).some((line) => line.verdict === 'final_correct'),
  ).length
  const appendLine = async (line: WorkbookLine): Promise<boolean> => {
    if (busy) return false
    const updated: WorkbookProgress = {
      ...data.progress,
      questions: { ...data.progress.questions, [question.id]: [...lines, line] },
    }
    setBusy(true)
    try {
      const saved = await service.saveProgress(updated)
      setData({ ...data, progress: saved.progress })
      onProgressChange?.(saved.progress, saved.warning)
      setWarning(saved.warning ?? '')
      setError('')
      return true
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this line.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const reset = async () => {
    setBusy(true)
    try {
      const saved = await service.resetProgress()
      setData({ ...data, progress: saved.progress })
      onProgressChange?.(saved.progress, saved.warning)
      setWarning(saved.warning ?? '')
      setResetCount((value) => value + 1)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not reset the demo.')
    } finally {
      setBusy(false)
      setConfirmReset(false)
    }
  }

  return (
    <Stack spacing={2.5}>
        <div className="math-workbook__heading">
          <div>
            <Typography component="h3" variant="h5" fontWeight={700}>Student workbook</Typography>
            <Typography color="text.secondary">Sample practice - you can jump to any question.</Typography>
          </div>
          <Button disabled={busy} onClick={() => setConfirmReset(true)}>Reset demo</Button>
        </div>
        <Dialog open={confirmReset} onClose={() => { if (!busy) setConfirmReset(false) }} aria-labelledby="math-workbook-reset-title">
          <DialogTitle id="math-workbook-reset-title">Reset demo progress?</DialogTitle>
          <DialogContent>
            <DialogContentText>This removes all saved working, mastery, assignments, check-ins, and points for this demo from this browser.</DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={() => setConfirmReset(false)}>Cancel</Button>
            <Button disabled={busy} onClick={() => void reset()}>Reset progress</Button>
          </DialogActions>
        </Dialog>
        {warning && <Alert severity="warning">{warning}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        {!validQuestion && <Alert severity="warning">Unknown question number; showing question 1.</Alert>}
        <div>
          <Typography variant="body2" id="math-workbook-progress">
            Practice completion: {completedCount} of {data.questions.length} questions
          </Typography>
          <LinearProgress
            variant="determinate"
            value={completedCount / data.questions.length * 100}
            aria-labelledby="math-workbook-progress"
          />
        </div>
        <div>
          <Button size="small" aria-expanded={showBar} onClick={() => setShowBar(!showBar)}>
            {showBar ? 'Hide question bar' : 'Show question bar'}
          </Button>
          {showBar && (
            <nav aria-label="Practice questions" className="math-workbook__question-bar">
              {data.questions.map((item, index) => (
                <Button
                  key={item.id}
                  variant={questionIndex === index ? 'contained' : 'outlined'}
                  aria-label={`Question ${index + 1}${(data.progress.questions[item.id] ?? []).some((line) => line.verdict === 'final_correct') ? ', complete' : ''}`}
                  aria-current={questionIndex === index ? 'step' : undefined}
                  disabled={busy}
                  onClick={() => selectQuestion(index)}
                >
                  {index + 1}
                </Button>
              ))}
            </nav>
          )}
        </div>
        <QuestionWorkspace
          key={`${question.id}:${resetCount}`}
          question={question}
          lesson={lesson}
          questionNumber={questionIndex + 1}
          lines={lines}
          busy={busy}
          onAppendLine={appendLine}
          onHintUsed={async () => true}
        >
          <Stack direction="row" justifyContent="space-between">
            <Button disabled={busy || questionIndex === 0} onClick={() => selectQuestion(questionIndex - 1)}>Previous</Button>
            <Button disabled={busy || questionIndex === data.questions.length - 1} onClick={() => selectQuestion(questionIndex + 1)}>Next</Button>
          </Stack>
        </QuestionWorkspace>
    </Stack>
  )
}
