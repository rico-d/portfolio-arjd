import { useEffect, useState } from 'react'
import { Alert, Button, LinearProgress, Stack, Typography } from '@mui/material'
import { nextSeed, studentSessions } from '../assignments'
import { calculateMastery, nextDifficulty } from '../engine/mastery'
import { checkStep } from '../engine/stepChecker'
import { recommendSubtopic, SKILL_ORDER } from '../skills'
import { claimDiagnostic } from '../points'
import type { MathTutorService } from '../services/MathTutorService'
import type { CheckIn as CheckInRecord, Question, QuestionRequest, Subtopic, SubtopicId, WorkbookProgress } from '../types'
import MathInput from './MathInput'

interface Props {
  service: MathTutorService
  studentId: string
  subtopics: readonly Subtopic[]
  progress: WorkbookProgress
  onSaved: (progress: WorkbookProgress, warning?: string) => void
  onBack: () => void
  onPractice: (id: SubtopicId) => void
}

export default function CheckIn({ service, studentId, subtopics, progress, onSaved, onBack, onPractice }: Props) {
  const [loaded, setLoaded] = useState<{ key: string; question: Question } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const studentCheckIns = progress.checkIns.filter((item) => item.studentId === studentId)
  const latest = studentCheckIns.at(-1)
  const active = studentCheckIns.find((item) => item.answers.length < SKILL_ORDER.length)
  const topic = active ? SKILL_ORDER[active.answers.length] : undefined
  let request: QuestionRequest | undefined
  let requestError = ''
  if (topic) {
    try {
      request = {
        subtopicId: topic,
        difficulty: nextDifficulty(calculateMastery(studentSessions(progress, studentId, topic)).probability),
        seed: nextSeed(progress, studentId, topic),
      }
    } catch (reason) {
      requestError = reason instanceof Error ? reason.message : 'Could not prepare this question.'
    }
  }
  const key = request ? `${request.subtopicId}:${request.difficulty}:${request.seed}` : ''
  const requestTopic = request?.subtopicId
  const requestDifficulty = request?.difficulty
  const requestSeed = request?.seed

  useEffect(() => {
    if (requestTopic === undefined || requestDifficulty === undefined || requestSeed === undefined) return
    let alive = true
    const selected: QuestionRequest = { subtopicId: requestTopic, difficulty: requestDifficulty, seed: requestSeed }
    service.getQuestion(selected).then((question) => {
      if (alive) { setLoaded({ key: `${requestTopic}:${requestDifficulty}:${requestSeed}`, question }); setError('') }
    }).catch((reason: unknown) => {
      if (alive) setError(reason instanceof Error ? reason.message : 'Could not load the check-in question.')
    })
    return () => { alive = false }
  }, [service, requestTopic, requestDifficulty, requestSeed])

  const title = (id: SubtopicId) => {
    const item = subtopics.find((subtopic) => subtopic.id === id)
    if (!item) throw new Error('A check-in subtopic is unavailable.')
    return item.title
  }
  const start = async () => {
    if (busy) return
    setBusy(true)
    try {
      const current = await service.loadProgress()
      if (current.progress.checkIns.some((item) => item.studentId === studentId && item.answers.length < SKILL_ORDER.length)) {
        onSaved(current.progress, current.warning)
        throw new Error('An unfinished check-in was found. Continue it below.')
      }
      const checkIn: CheckInRecord = { id: crypto.randomUUID(), studentId, startedAt: new Date().toISOString(), answers: [] }
      const saved = await service.saveProgress({ ...current.progress, checkIns: [...current.progress.checkIns, checkIn] })
      onSaved(saved.progress, saved.warning ?? current.warning)
      setError('')
      setFeedback('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not start the check-in.')
    } finally {
      setBusy(false)
    }
  }
  const submit = async (value: string): Promise<boolean> => {
    if (busy || !active || !request || !loaded || loaded.key !== key) return false
    let verdict
    try {
      verdict = checkStep({
        question: loaded.question.prompt, line: value, previousLines: [],
        solutionPath: loaded.question.steps.map((step) => step.line), finalAnswer: loaded.question.finalAnswer,
      })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not check the answer.')
      return false
    }
    if (verdict !== 'final_correct' && verdict !== 'incorrect') {
      setFeedback(verdict === 'invalid_input' ? 'Could not read this as math. Try again.' : verdict === 'undetermined'
        ? 'This answer could not be checked. Try a supported final answer.'
        : 'Enter a final answer in the form x=number.')
      return false
    }
    setBusy(true)
    try {
      const current = await service.loadProgress()
      const existing = current.progress.checkIns.find((item) => item.id === active.id && item.studentId === studentId)
      if (!existing || existing.answers.length !== active.answers.length || nextSeed(current.progress, studentId, request.subtopicId) !== request.seed) {
        onSaved(current.progress, current.warning)
        throw new Error('Progress changed. Review the current check-in before answering.')
      }
      const updated: CheckInRecord = {
        ...existing,
        answers: [...existing.answers, { request, line: { value, verdict, source: 'entered' }, answeredAt: new Date().toISOString() }],
      }
      const updatedProgress: WorkbookProgress = {
        ...current.progress,
        checkIns: current.progress.checkIns.map((item) => item.id === existing.id ? updated : item),
      }
      const saved = await service.saveProgress(claimDiagnostic(updatedProgress, studentId, request))
      onSaved(saved.progress, saved.warning ?? current.warning)
      setFeedback(verdict === 'final_correct' ? 'Correct answer recorded.' : 'Incorrect answer recorded.')
      setError('')
      return true
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this answer.')
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Check-in">
      <Stack spacing={2}>
        <Button onClick={onBack} disabled={busy}>Back to skill map</Button>
        <Typography component="h3" variant="h5">Check-in</Typography>
        <Typography>Answer one question per subtopic. Correct and incorrect final answers each count once toward mastery; unreadable answers do not. Check-ins do not earn points.</Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {requestError && <Alert severity="error">{requestError}</Alert>}
        {feedback && <Alert severity="info" role="status">{feedback}</Alert>}
        {active && topic && (
          <>
            <Typography id="check-in-progress">{active.answers.length} of {SKILL_ORDER.length} answers recorded</Typography>
            <LinearProgress variant="determinate" value={active.answers.length / SKILL_ORDER.length * 100} aria-labelledby="check-in-progress" />
            <Typography fontWeight={700}>{title(topic)} - question {active.answers.length + 1}</Typography>
            {!loaded || loaded.key !== key ? <Typography>{error || requestError ? 'Question could not be loaded.' : 'Loading question...'}</Typography> : (
              <>
                <Typography component="h4" variant="h6">Solve: {loaded.question.prompt}</Typography>
                <MathInput key={key} disabled={busy} onSubmit={submit} />
              </>
            )}
          </>
        )}
        {latest && !active && (
          <>
            <Typography>Latest check-in complete.</Typography>
            <ul>{latest.answers.map((answer) => <li key={answer.request.subtopicId}>{title(answer.request.subtopicId)}: {answer.line.verdict === 'final_correct' ? 'correct' : 'incorrect'}</li>)}</ul>
            <Alert severity="success">Recommended: {title(recommendSubtopic(progress, studentId, latest.answers))}. Its prerequisites are met.</Alert>
            <Button variant="contained" onClick={() => onPractice(recommendSubtopic(progress, studentId, latest.answers))}>Practice recommendation</Button>
          </>
        )}
        {!active && <Button disabled={busy} onClick={() => void start()}>{latest ? 'Start another check-in' : 'Start check-in'}</Button>}
      </Stack>
    </section>
  )
}
