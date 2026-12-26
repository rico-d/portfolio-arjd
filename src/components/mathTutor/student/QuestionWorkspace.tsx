import { useState } from 'react'
import type { ReactNode } from 'react'
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material'
import { checkStep } from '../engine/stepChecker'
import type { StepVerdict } from '../engine/stepChecker'
import type { Lesson, Question, WorkbookLine } from '../types'
import MathInput from './MathInput'

const verdicts: Record<StepVerdict, { label: string; severity: 'success' | 'info' | 'warning' | 'error' }> = {
  final_correct: { label: 'Final answer correct', severity: 'success' },
  on_path: { label: 'Correct step', severity: 'success' },
  valid_off_path: { label: 'Correct step - a different path', severity: 'success' },
  no_progress: { label: 'This repeats an earlier line', severity: 'info' },
  invalid_input: { label: 'Could not read this as math', severity: 'warning' },
  incorrect: { label: 'This step is not equivalent', severity: 'error' },
  undetermined: { label: 'Could not determine whether this is correct', severity: 'info' },
}

interface QuestionWorkspaceProps {
  question: Question
  lesson: Lesson
  questionNumber: number
  lines: WorkbookLine[]
  busy: boolean
  helpEnabled?: boolean
  onAppendLine: (line: WorkbookLine) => Promise<boolean>
  onHintUsed: () => Promise<boolean>
  children: ReactNode
}

export default function QuestionWorkspace({
  question, lesson, questionNumber, lines, busy, helpEnabled = true, onAppendLine, onHintUsed, children,
}: QuestionWorkspaceProps) {
  const [showIncorrect, setShowIncorrect] = useState(false)
  const [showLesson, setShowLesson] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [feedback, setFeedback] = useState<StepVerdict | null>(null)
  const [error, setError] = useState('')
  const completed = lines.some((line) => line.verdict === 'final_correct')
  const hiddenIncorrect = lines.filter((line) => line.verdict === 'incorrect').length
  const solutionPath = question.steps.map((step) => step.line)
  const acceptedLines = lines
    .filter((line) => line.verdict === 'on_path' || line.verdict === 'valid_off_path' || line.verdict === 'final_correct')
    .map((line) => line.value)
  const furthestPathIndex = acceptedLines.reduce((furthest, line) => {
    const index = solutionPath.findIndex((step) => step.replace(/\s/g, '') === line.replace(/\s/g, ''))
    return Math.max(furthest, index)
  }, -1)
  const nextStep = question.steps[furthestPathIndex + 1]

  const saveLine = async (value: string, source: WorkbookLine['source']): Promise<boolean> => {
    if (busy || completed) return false
    if (value.length > 200) {
      setFeedback('invalid_input')
      return false
    }
    let verdict: StepVerdict
    try {
      verdict = checkStep({ question: question.prompt, line: value, previousLines: acceptedLines, solutionPath, finalAnswer: question.finalAnswer })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not check this line.')
      return false
    }
    if (!await onAppendLine({ value, verdict, source })) return false
    setFeedback(verdict)
    setError('')
    setShowHint(false)
    return true
  }

  const toggleHint = async () => {
    if (showHint) {
      setShowHint(false)
    } else if (await onHintUsed()) {
      setShowHint(true)
    }
  }

  return (
    <div className="math-workbook__layout">
      <Paper className="math-workbook__question" variant="outlined">
        <Stack spacing={2}>
          <Typography variant="overline">{lesson.title} - question {questionNumber}</Typography>
          <Typography component="h4" variant="h5">Solve: {question.prompt}</Typography>
          <div>
            <div className="math-workbook__heading">
              <Typography component="h5" fontWeight={700}>Working lines</Typography>
              <Button size="small" aria-pressed={showIncorrect} onClick={() => setShowIncorrect(!showIncorrect)}>
                {showIncorrect ? 'Hide incorrect lines' : 'Show incorrect lines'}
              </Button>
            </div>
            {lines.length === 0 && <Typography color="text.secondary">Your working will appear here.</Typography>}
            {!showIncorrect && hiddenIncorrect > 0 && (
              <Typography variant="body2">{hiddenIncorrect} incorrect {hiddenIncorrect === 1 ? 'line is' : 'lines are'} hidden.</Typography>
            )}
            <ol className="math-workbook__lines">
              {lines.map((line, index) => line.verdict === 'incorrect' && !showIncorrect ? null : (
                <li key={`${index}:${line.value}`}>
                  <Alert severity={verdicts[line.verdict].severity}>
                    <strong>{line.value || '(empty)'}</strong> - {verdicts[line.verdict].label}
                    {line.source === 'skipped' && ' (revealed by skip)'}
                  </Alert>
                </li>
              ))}
            </ol>
          </div>
          {error && <Alert severity="error">{error}</Alert>}
          {feedback && <Alert severity={verdicts[feedback].severity} role="status">{verdicts[feedback].label}</Alert>}
          {lines.some((line) => line.source === 'skipped') && (
            <Alert severity="warning">A skipped step is recorded and counts against this question.</Alert>
          )}
          {completed ? (
            <Alert severity="success">Question complete. You can revisit your working at any time.</Alert>
          ) : (
            <>
              <MathInput disabled={busy} onSubmit={(value) => saveLine(value, 'entered')} />
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {helpEnabled && <Button disabled={busy || !nextStep} onClick={() => void toggleHint()}>
                  {showHint ? 'Hide hint' : 'Hint'}
                </Button>}
                <Button disabled={busy || !nextStep} onClick={() => { if (nextStep) void saveLine(nextStep.line, 'skipped') }}>
                  Skip step
                </Button>
              </Stack>
              {showHint && nextStep && <Alert severity="info">{nextStep.hint} (No penalty.)</Alert>}
            </>
          )}
          {helpEnabled && <Box>
            <Button aria-expanded={showLesson} onClick={() => setShowLesson(!showLesson)}>
              {showLesson ? 'Hide lesson' : 'Open lesson'}
            </Button>
          </Box>}
          {children}
        </Stack>
      </Paper>
      {helpEnabled && showLesson && (
        <Box component="aside" className="math-workbook__lesson" aria-label="Lesson">
          <Typography component="h4" variant="h6">{lesson.title}</Typography>
          <Typography>{lesson.explanation}</Typography>
          <Typography fontWeight={700}>Worked example: {lesson.example.question}</Typography>
          <ol>
            {lesson.example.steps.map((step) => <li key={step.line}>{step.line} - {step.hint}</li>)}
          </ol>
        </Box>
      )}
    </div>
  )
}
