import { useEffect, useState } from 'react'
import { Alert, Button, LinearProgress, Stack, Typography } from '@mui/material'
import { adaptiveStatus, assignmentStatus, completedCount, emptyWork, nextSeed, questionKey, studentSessions, today } from '../assignments'
import { calculateMastery, isComplete, nextDifficulty } from '../engine/mastery'
import { claimCompletion } from '../points'
import type { MathTutorService } from '../services/MathTutorService'
import type { AdaptiveAttempt, AdaptiveSession, Assignment, AssignmentWork, Lesson, Question, QuestionRequest, SubtopicId, WorkbookLine, WorkbookProgress } from '../types'
import QuestionWorkspace from './QuestionWorkspace'

interface Props {
  service: MathTutorService
  studentId: string
  assignment: Assignment
  progress: WorkbookProgress
  onSaved: (progress: WorkbookProgress, warning?: string) => void
  onBack: () => void
}

export default function AssignedTask({ service, studentId, assignment, progress, onSaved, onBack }: Props) {
  const [index, setIndex] = useState(0)
  const [attemptIndex, setAttemptIndex] = useState(0)
  const [loaded, setLoaded] = useState<{ key: string; question: Question; lesson: Lesson } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const work = assignment.work.find((item) => item.studentId === studentId) ?? emptyWork(studentId)
  const subtopic = assignment.subtopicIds[index]
  const session = subtopic ? work.sessions[subtopic] : undefined
  const attempt = session?.attempts[attemptIndex]
  const request = assignment.mode === 'custom' ? assignment.questions[index] : attempt?.request
  const key = request ? questionKey(request) : ''
  const requestTopic = request?.subtopicId
  const requestDifficulty = request?.difficulty
  const requestSeed = request?.seed

  useEffect(() => {
    if (requestTopic === undefined || requestDifficulty === undefined || requestSeed === undefined) return
    let active = true
    const selected: QuestionRequest = { subtopicId: requestTopic, difficulty: requestDifficulty, seed: requestSeed }
    Promise.all([service.getQuestion(selected), service.getLesson(requestTopic)]).then(([question, lesson]) => {
      if (active) { setLoaded({ key: questionKey(selected), question, lesson }); setError('') }
    }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load this question.') })
    return () => { active = false }
  }, [service, requestTopic, requestDifficulty, requestSeed])

  const persist = async (updated: AssignmentWork, completed?: { request: QuestionRequest; lines: WorkbookLine[] }): Promise<boolean> => {
    if (busy) return false
    if (assignment.startDate > today()) { setError('This assignment has not started yet.'); return false }
    setBusy(true)
    try {
      const current = await service.loadProgress()
      const existing = current.progress.assignments.find((item) => item.id === assignment.id && item.studentIds.includes(studentId))
      if (!existing) throw new Error('This assignment is no longer available.')
      const updatedAssignment = { ...existing, work: [...existing.work.filter((item) => item.studentId !== studentId), updated] }
      const progressToSave: WorkbookProgress = {
        ...current.progress,
        assignments: current.progress.assignments.map((item) => item.id === existing.id ? updatedAssignment : item),
      }
      const scored = completed ? claimCompletion(progressToSave, studentId, completed.request, completed.lines, 'assignment', existing.dueDate) : progressToSave
      const saved = await service.saveProgress(scored)
      onSaved(saved.progress, saved.warning ?? current.warning)
      setError('')
      return true
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this assignment.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const newAttempt = (topic: SubtopicId): AdaptiveAttempt => {
    const mastery = calculateMastery(studentSessions(progress, studentId, topic))
    return { request: { subtopicId: topic, difficulty: nextDifficulty(mastery.probability), seed: nextSeed(progress, studentId, topic) }, hintUsed: false, lines: [] }
  }
  const saveSession = (topic: SubtopicId, updated: AdaptiveSession, completed?: AdaptiveAttempt) =>
    persist({ ...work, sessions: { ...work.sessions, [topic]: updated } }, completed)
  const start = async () => {
    if (!subtopic || session) return
    try {
      if (await saveSession(subtopic, { target: assignment.target, attempts: [newAttempt(subtopic)], startedAt: new Date().toISOString() })) setAttemptIndex(0)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not start this subtopic.')
    }
  }
  const next = async () => {
    if (!subtopic || !session || !attempt) return
    if (attemptIndex < session.attempts.length - 1) { setAttemptIndex(attemptIndex + 1); return }
    if (!isComplete(attempt) || adaptiveStatus(progress, studentId, subtopic, session) !== 'in_progress') return
    try {
      if (await saveSession(subtopic, { ...session, attempts: [...session.attempts, newAttempt(subtopic)] })) setAttemptIndex(attemptIndex + 1)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the next question.')
    }
  }
  const updateAttempt = (updated: AdaptiveAttempt) => {
    if (!subtopic || !session) return Promise.resolve(false)
    return saveSession(
      subtopic,
      { ...session, attempts: session.attempts.map((item, position) => position === attemptIndex ? updated : item) },
      attempt && !isComplete(attempt) && isComplete(updated) ? updated : undefined,
    )
  }
  const lines: WorkbookLine[] = assignment.mode === 'custom' ? work.questions[key] ?? [] : attempt?.lines ?? []
  const status = assignmentStatus(progress, assignment, studentId)
  const currentStatus = session && subtopic ? adaptiveStatus(progress, studentId, subtopic, session) : null
  const total = assignment.mode === 'custom' ? assignment.questions.length : assignment.subtopicIds.length
  const finished = assignment.mode === 'custom'
    ? completedCount(work, assignment)
    : assignment.subtopicIds.filter((topic) => {
      const item = work.sessions[topic]
      return item && adaptiveStatus(progress, studentId, topic, item) === 'target_met'
    }).length

  return (
    <Stack spacing={2}>
      <Button onClick={onBack} disabled={busy}>Back to tasks</Button>
      <Typography component="h3" variant="h5">{assignment.title}</Typography>
      <Typography>Status: {status} - due {assignment.dueDate}{assignment.dueDate < today() ? ' (past due; late work accepted)' : ''}</Typography>
      <Typography id="assignment-progress">{finished} of {total} {assignment.mode === 'custom' ? 'questions' : 'subtopics'} complete</Typography>
      <LinearProgress variant="determinate" value={finished / total * 100} aria-labelledby="assignment-progress" />
      {error && <Alert severity="error">{error}</Alert>}
      {status === 'complete' && <Alert severity="success">Assignment complete. Your teacher can see the result.</Alert>}
      {status === 'needs help' && <Alert severity="warning">This assignment needs help after 15 questions.</Alert>}
      <nav aria-label={assignment.mode === 'custom' ? 'Assignment questions' : 'Assignment subtopics'}>
        {(assignment.mode === 'custom' ? assignment.questions.map((_, i) => `Question ${i + 1}`) : assignment.subtopicIds).map((label, position) => (
          <Button key={label} variant={index === position ? 'contained' : 'outlined'} disabled={busy} onClick={() => { setIndex(position); setAttemptIndex(0) }}>{label}</Button>
        ))}
      </nav>
      {assignment.mode === 'adaptive' && !session && <Button variant="contained" disabled={busy} onClick={() => void start()}>Start subtopic</Button>}
      {session && (
        <>
          <Typography>Target: {session.target} - {session.attempts.length} of 15 questions</Typography>
          {currentStatus === 'target_met' && <Alert severity="success">Subtopic target reached.</Alert>}
          {currentStatus === 'needs_help' && <Alert severity="warning">This subtopic needs help.</Alert>}
          <nav aria-label="Adaptive assignment questions">
            {session.attempts.map((item, position) => (
              <Button key={questionKey(item.request)} disabled={busy} variant={attemptIndex === position ? 'contained' : 'outlined'} onClick={() => setAttemptIndex(position)}>Question {position + 1}</Button>
            ))}
          </nav>
        </>
      )}
      {request && (!loaded || loaded.key !== key ? <Typography>{error ? 'Question could not be loaded.' : 'Loading question...'}</Typography> : (
        <QuestionWorkspace
          key={`${assignment.id}:${key}`}
          question={loaded.question}
          lesson={loaded.lesson}
          questionNumber={assignment.mode === 'custom' ? index + 1 : attemptIndex + 1}
          lines={lines}
          busy={busy}
          helpEnabled={assignment.helpEnabled}
          onAppendLine={(line) => assignment.mode === 'custom'
            ? persist(
              { ...work, questions: { ...work.questions, [key]: [...lines, line] } },
              line.verdict === 'final_correct' ? { request, lines: [...lines, line] } : undefined,
            )
            : attempt ? updateAttempt({ ...attempt, lines: [...attempt.lines, line] }) : Promise.resolve(false)}
          onHintUsed={() => assignment.mode === 'custom' || !attempt || attempt.hintUsed
            ? Promise.resolve(true) : updateAttempt({ ...attempt, hintUsed: true })}
        >
          {session && attempt && <Button disabled={busy || (attemptIndex === session.attempts.length - 1 && (!isComplete(attempt) || currentStatus !== 'in_progress'))} onClick={() => void next()}>Next question</Button>}
        </QuestionWorkspace>
      ))}
    </Stack>
  )
}
