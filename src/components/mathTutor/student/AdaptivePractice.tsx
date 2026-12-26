import { useEffect, useState } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, LinearProgress, Stack, Typography } from '@mui/material'
import { useSearchParams } from 'react-router-dom'
import { calculateMastery, isComplete, nextDifficulty, sessionStatus, targetMet } from '../engine/mastery'
import { nextSeed, studentSessions } from '../assignments'
import { claimCompletion } from '../points'
import type { AdaptiveAttempt, AdaptiveSession, AdaptiveTrack, DemoStudent, Lesson, MasteryTarget, Question, QuestionRequest, Subtopic, WorkbookLine, WorkbookProgress } from '../types'
import type { MathTutorService } from '../services/MathTutorService'
import QuestionWorkspace from './QuestionWorkspace'

interface AdaptiveData {
  progress: WorkbookProgress
  student: DemoStudent
  subtopics: readonly Subtopic[]
}

interface LoadedQuestion {
  key: string
  question: Question
  lesson: Lesson
}

export default function AdaptivePractice({ service, onProgressChange }: { service: MathTutorService; onProgressChange?: (progress: WorkbookProgress, warning?: string) => void }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [data, setData] = useState<AdaptiveData | null>(null)
  const [loaded, setLoaded] = useState<LoadedQuestion | null>(null)
  const [target, setTarget] = useState<MasteryTarget>('proficient')
  const [warning, setWarning] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const [showBar, setShowBar] = useState(true)
  const [confirmReset, setConfirmReset] = useState(false)
  const requestedStudent = searchParams.get('student')

  useEffect(() => {
    let active = true
    Promise.all([service.getSubtopics(), service.getClass(), service.loadProgress()])
      .then(([subtopics, demoClass, saved]) => {
        if (!active) return
        if (!subtopics.length || !demoClass.students.length) throw new Error('Demo students or subtopics are unavailable.')
        setData({ subtopics, student: demoClass.students.find((student) => student.id === requestedStudent) ?? demoClass.students[0], progress: saved.progress })
        setWarning(saved.warning ?? '')
        setError('')
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load adaptive practice.')
      })
    return () => { active = false }
  }, [service, reload, requestedStudent])

  const requestedTopic = searchParams.get('topic')
  const topic = data?.subtopics.find((item) => item.id === requestedTopic)
    ?? data?.subtopics.find((item) => item.id === 'two-step')
    ?? data?.subtopics[0]
  const track = data?.progress.adaptive.find((item) => item.studentId === data.student.id && item.subtopicId === topic?.id)
  const rawSession = searchParams.get('session')
  const validSession = rawSession === null || (
    /^[1-9]\d*$/.test(rawSession) && Number(rawSession) <= (track?.sessions.length ?? 0)
  )
  const sessionIndex = validSession && rawSession !== null ? Number(rawSession) - 1 : (track?.sessions.length ?? 0) - 1
  const session = track?.sessions[sessionIndex]
  const rawQuestion = searchParams.get('question')
  const validQuestion = rawQuestion === null || (
    /^[1-9]\d*$/.test(rawQuestion) && Number(rawQuestion) <= (session?.attempts.length ?? 0)
  )
  const questionIndex = validQuestion && rawQuestion !== null ? Number(rawQuestion) - 1 : 0
  const attempt = session?.attempts[questionIndex]
  const request = attempt?.request
  const requestKey = request ? `${request.subtopicId}:${request.difficulty}:${request.seed}` : ''
  const requestTopic = request?.subtopicId
  const requestDifficulty = request?.difficulty
  const requestSeed = request?.seed

  useEffect(() => {
    if (requestTopic === undefined || requestDifficulty === undefined || requestSeed === undefined) return
    let active = true
    const selected: QuestionRequest = { subtopicId: requestTopic, difficulty: requestDifficulty, seed: requestSeed }
    Promise.all([service.getQuestion(selected), service.getLesson(requestTopic)])
      .then(([question, lesson]) => {
        if (!active) return
        setLoaded({ key: `${requestTopic}:${requestDifficulty}:${requestSeed}`, question, lesson })
        setError('')
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load this question.')
      })
    return () => { active = false }
  }, [service, requestTopic, requestDifficulty, requestSeed, reload])

  const navigate = (changes: { topic?: string; question?: number; session?: number; resetSession?: boolean }) => {
    const next = new URLSearchParams(searchParams)
    next.set('view', 'workbook')
    next.set('mode', 'adaptive')
    if (changes.topic) next.set('topic', changes.topic)
    if (changes.resetSession) next.delete('session')
    if (changes.session !== undefined) next.set('session', String(changes.session))
    if (changes.question !== undefined) next.set('question', String(changes.question))
    else next.delete('question')
    setSearchParams(next)
  }

  if (!data) {
    return error
      ? <><Alert severity="error">{error}</Alert><Button onClick={() => setReload((value) => value + 1)}>Retry loading adaptive practice</Button></>
      : <div>Loading adaptive practice...</div>
  }
  if (!topic) return <Alert severity="error">No subtopics are available.</Alert>

  const allSessions = studentSessions(data.progress, data.student.id, topic.id)
  const mastery = calculateMastery(allSessions)
  const sessionPosition = session ? allSessions.indexOf(session) : -1
  const sessionMastery = calculateMastery(sessionPosition < 0 ? [] : allSessions.slice(0, sessionPosition + 1))
  const status = session ? sessionStatus(session, sessionMastery) : null
  const latestSession = track?.sessions[track.sessions.length - 1]
  const latestStatus = latestSession ? sessionStatus(latestSession, mastery) : null
  const targetAlreadyMet = targetMet(mastery.level, target)

  const persist = async (progress: WorkbookProgress): Promise<boolean> => {
    setBusy(true)
    try {
      const saved = await service.saveProgress(progress)
      setData({ ...data, progress: saved.progress })
      onProgressChange?.(saved.progress, saved.warning)
      setWarning(saved.warning ?? '')
      setError('')
      return true
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save adaptive practice.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const saveTrack = (updated: AdaptiveTrack, completed?: AdaptiveAttempt) => {
    const progress: WorkbookProgress = {
      ...data.progress,
      adaptive: [
        ...data.progress.adaptive.filter((item) => item.studentId !== updated.studentId || item.subtopicId !== updated.subtopicId),
        updated,
      ],
    }
    return persist(completed ? claimCompletion(progress, data.student.id, completed.request, completed.lines, 'practice') : progress)
  }

  const newAttempt = (): AdaptiveAttempt => {
    const seed = nextSeed(data.progress, data.student.id, topic.id)
    return { request: { subtopicId: topic.id, difficulty: nextDifficulty(mastery.probability), seed }, hintUsed: false, lines: [] }
  }

  const start = async () => {
    if (busy || latestStatus === 'in_progress') return
    try {
      const nextSession: AdaptiveSession = { target, attempts: [newAttempt()], startedAt: new Date().toISOString() }
      const updated: AdaptiveTrack = {
        studentId: data.student.id,
        subtopicId: topic.id,
        sessions: [...(track?.sessions ?? []), nextSession],
      }
      if (await saveTrack(updated)) navigate({ topic: topic.id, session: updated.sessions.length, question: 1 })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not start adaptive practice.')
    }
  }

  const updateAttempt = (updatedAttempt: AdaptiveAttempt) => {
    if (!track || !session) return Promise.resolve(false)
    const updatedSession = {
      ...session,
      attempts: session.attempts.map((item, index) => index === questionIndex ? updatedAttempt : item),
    }
    return saveTrack(
      { ...track, sessions: track.sessions.map((item, index) => index === sessionIndex ? updatedSession : item) },
      attempt && !isComplete(attempt) && isComplete(updatedAttempt) ? updatedAttempt : undefined,
    )
  }

  const nextQuestion = async () => {
    if (!track || !session || !attempt || busy) return
    if (questionIndex < session.attempts.length - 1) {
      navigate({ topic: topic.id, question: questionIndex + 2 })
      return
    }
    if (sessionIndex !== track.sessions.length - 1 || !isComplete(attempt) || status !== 'in_progress' || session.attempts.length >= 15) return
    try {
      const updatedSession = { ...session, attempts: [...session.attempts, newAttempt()] }
      const updatedTrack = { ...track, sessions: [...track.sessions.slice(0, -1), updatedSession] }
      if (await saveTrack(updatedTrack)) navigate({ topic: topic.id, question: updatedSession.attempts.length })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the next question.')
    }
  }

  const reset = async () => {
    setBusy(true)
    try {
      const saved = await service.resetProgress()
      setData({ ...data, progress: saved.progress })
      onProgressChange?.(saved.progress, saved.warning)
      setWarning(saved.warning ?? '')
      setError('')
      navigate({ topic: topic.id, resetSession: true })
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
          <Typography component="h3" variant="h5" fontWeight={700}>Adaptive practice</Typography>
          <Typography color="text.secondary">Demo learner: {data.student.name}</Typography>
        </div>
        <Button disabled={busy} onClick={() => setConfirmReset(true)}>Reset demo</Button>
      </div>
      <Dialog open={confirmReset} onClose={() => { if (!busy) setConfirmReset(false) }} aria-labelledby="adaptive-reset-title">
        <DialogTitle id="adaptive-reset-title">Reset demo progress?</DialogTitle>
        <DialogContent><DialogContentText>This removes all saved working, mastery, assignments, check-ins, and points for this demo from this browser.</DialogContentText></DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setConfirmReset(false)}>Cancel</Button>
          <Button disabled={busy} onClick={() => void reset()}>Reset progress</Button>
        </DialogActions>
      </Dialog>
      {warning && <Alert severity="warning">{warning}</Alert>}
      {error && <Alert severity="error">{error} <Button onClick={() => setReload((value) => value + 1)}>Retry</Button></Alert>}
      {requestedTopic && !data.subtopics.some((item) => item.id === requestedTopic) && (
        <Alert severity="warning">Unknown subtopic; showing {topic.title}.</Alert>
      )}
      {track && !validSession && <Alert severity="warning">Unknown session; showing the latest session.</Alert>}
      {session && !validQuestion && <Alert severity="warning">Unknown question number; showing question 1.</Alert>}
      <div className="math-workbook__selectors">
        <label htmlFor="adaptive-topic">Subtopic</label>
        <select id="adaptive-topic" value={topic.id} disabled={busy} onChange={(event) => navigate({ topic: event.target.value, resetSession: true })}>
          {data.subtopics.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
        <label htmlFor="adaptive-target">Target for a new session</label>
        <select
          id="adaptive-target"
          value={target}
          disabled={busy || latestStatus === 'in_progress'}
          onChange={(event) => {
            const value = event.target.value
            if (value === 'developing' || value === 'proficient' || value === 'mastered') setTarget(value)
          }}
        >
          <option value="developing">Developing</option>
          <option value="proficient">Proficient</option>
          <option value="mastered">Mastered</option>
        </select>
      </div>
      {track && track.sessions.length > 1 && (
        <div className="math-workbook__selectors">
          <label htmlFor="adaptive-session">Review session</label>
          <select
            id="adaptive-session"
            value={sessionIndex + 1}
            disabled={busy}
            onChange={(event) => navigate({ topic: topic.id, session: Number(event.target.value), question: 1 })}
          >
            {track.sessions.map((item, index) => <option key={index} value={index + 1}>Session {index + 1} - {item.target}</option>)}
          </select>
        </div>
      )}
      <div>
        <Typography variant="body2" id="adaptive-mastery">
          Estimated mastery: {Math.round(mastery.probability * 100)}% - {mastery.level} ({mastery.questions} questions)
        </Typography>
        <LinearProgress variant="determinate" value={mastery.probability * 100} aria-labelledby="adaptive-mastery" />
      </div>
      {session && <Typography>Session target: {session.target} - {session.attempts.length} of 15 questions</Typography>}
      {status === 'target_met' && <Alert severity="success">Target reached. You can start another session.</Alert>}
      {status === 'needs_help' && <Alert severity="warning">Needs help: the target was not reached within 15 questions.</Alert>}
      {(!latestSession || latestStatus !== 'in_progress') && (
        <div>
          {targetAlreadyMet && <Typography>This target is already reached; you can practise again or choose another target.</Typography>}
          <Button variant="contained" disabled={busy} onClick={() => void start()}>
            {targetAlreadyMet ? 'Practice again' : latestSession ? 'Start another session' : 'Start adaptive practice'}
          </Button>
        </div>
      )}
      {session && attempt && (
        <>
          <div>
            <Button size="small" aria-expanded={showBar} onClick={() => setShowBar(!showBar)}>
              {showBar ? 'Hide question bar' : 'Show question bar'}
            </Button>
            {showBar && (
              <nav aria-label="Adaptive questions" className="math-workbook__question-bar">
                {session.attempts.map((item, index) => (
                  <Button
                    key={`${item.request.difficulty}:${item.request.seed}`}
                    variant={questionIndex === index ? 'contained' : 'outlined'}
                    aria-label={`Question ${index + 1}${isComplete(item) ? ', complete' : ''}`}
                    aria-current={questionIndex === index ? 'step' : undefined}
                    disabled={busy}
                    onClick={() => navigate({ topic: topic.id, question: index + 1 })}
                  >
                    {index + 1}
                  </Button>
                ))}
              </nav>
            )}
          </div>
          {!loaded || loaded.key !== requestKey ? (
            <div>{error ? 'Question could not be loaded.' : 'Loading question...'}</div>
          ) : (
            <>
              <Typography>Difficulty: {attempt.request.difficulty}</Typography>
              <QuestionWorkspace
                key={`${sessionIndex}:${requestKey}`}
                question={loaded.question}
                lesson={loaded.lesson}
                questionNumber={questionIndex + 1}
                lines={attempt.lines}
                busy={busy}
                onAppendLine={(line: WorkbookLine) => updateAttempt({ ...attempt, lines: [...attempt.lines, line] })}
                onHintUsed={() => attempt.hintUsed ? Promise.resolve(true) : updateAttempt({ ...attempt, hintUsed: true })}
              >
                <Stack direction="row" justifyContent="space-between">
                  <Button disabled={busy || questionIndex === 0} onClick={() => navigate({ topic: topic.id, question: questionIndex })}>Previous</Button>
                  <Button
                    disabled={busy || (questionIndex === session.attempts.length - 1 && (sessionIndex !== (track?.sessions.length ?? 0) - 1 || !isComplete(attempt) || status !== 'in_progress'))}
                    onClick={() => void nextQuestion()}
                  >
                    Next
                  </Button>
                </Stack>
              </QuestionWorkspace>
            </>
          )}
        </>
      )}
    </Stack>
  )
}
