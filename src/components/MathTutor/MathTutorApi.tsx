import { useEffect, useState } from 'react'
import { Alert, Button, Checkbox, Container, FormControlLabel, Paper, Stack, TextField, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import MathInput from './student/MathInput'
import './student/Workbook.scss'

interface User {
  id: string
  name: string
  username: string
  role: 'teacher' | 'student'
}

interface Assignment {
  id: string
  title: string
  startDate: string
  dueDate: string
  helpEnabled: boolean
  questionCount: number
  studentIds?: string[]
}

interface Line {
  value: string
  verdict: string
  source: 'entered' | 'skipped'
}

interface QuestionResponse {
  assignment: Assignment
  question: { prompt: string }
  lines: Line[]
}

interface Report extends User {
  completed: number
  points: number
}

const apiBase = (import.meta.env.VITE_MATH_TUTOR_API_BASE_URL || import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const today = () => new Date().toISOString().slice(0, 10)

async function request<T>(path: string, token?: string, body?: object): Promise<T> {
  const response = await fetch(`${apiBase}/api/math-tutor${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (!response.ok) {
    let message = `Request failed (${response.status}).`
    const data: unknown = await response.json().catch(() => null)
    if (typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string') message = data.error
    throw new Error(message)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function message(reason: unknown) {
  return reason instanceof Error ? reason.message : 'The request could not be completed.'
}

export default function MathTutorApi() {
  const navigate = useNavigate()
  const [identity, setIdentity] = useState<{ token: string; user: User } | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const login = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const result = await request<{ token: string; user: User }>('/auth/login', undefined, { username, password })
      setIdentity(result)
      setPassword('')
      setError('')
    } catch (reason) {
      setError(message(reason))
    } finally {
      setBusy(false)
    }
  }

  const logout = async () => {
    if (!identity) return
    setBusy(true)
    try {
      await request<void>('/auth/logout', identity.token, {})
      setError('')
    } catch (reason) {
      setError(`Signed out locally, but the server session could not be revoked: ${message(reason)}`)
    } finally {
      setIdentity(null)
      setBusy(false)
    }
  }

  return (
    <main className="math-tutor">
      <header className="math-tutor__header">
        <Container maxWidth="lg" className="math-tutor__header-content">
          <Button className="math-tutor__portfolio-link" onClick={() => navigate('/')}>Portfolio</Button>
          <Typography component="p" className="math-tutor__demo-label">Math Tutor - API preview</Typography>
        </Container>
      </header>
      <Container maxWidth="lg" className="math-tutor__content">
        <Stack className="math-tutor__intro" spacing={1}>
          <Typography component="h1" className="math-tutor__title">Math Tutor</Typography>
          <Typography>A server-backed assignment preview. Use fictional test data only.</Typography>
        </Stack>
        <Paper className="math-tutor__panel" elevation={0}>
          <Stack spacing={2} className="math-workbook">
            <Alert severity="info">API preview currently supports generated assignments. Adaptive practice, check-ins, lessons and detailed reports remain available in browser demo mode.</Alert>
            {error && <Alert severity="error">{error}</Alert>}
            {!identity ? (
              <Stack component="form" spacing={2} onSubmit={(event) => void login(event)}>
                <Typography component="h2" variant="h5">Sign in</Typography>
                <TextField label="Username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
                <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
                <Button type="submit" variant="contained" disabled={busy}>Sign in</Button>
              </Stack>
            ) : (
              <>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Typography>Signed in as {identity.user.name} ({identity.user.role})</Typography>
                  <Button disabled={busy} onClick={() => void logout()}>Sign out</Button>
                </Stack>
                {identity.user.role === 'teacher'
                  ? <Teacher token={identity.token} />
                  : <Student token={identity.token} />}
              </>
            )}
          </Stack>
        </Paper>
      </Container>
    </main>
  )
}

function Teacher({ token }: { token: string }) {
  const [students, setStudents] = useState<User[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [title, setTitle] = useState('')
  const [studentIds, setStudentIds] = useState<string[]>([])
  const [subtopicId, setSubtopicId] = useState('one-step')
  const [difficulty, setDifficulty] = useState('easy')
  const [questionCount, setQuestionCount] = useState(1)
  const [startDate, setStartDate] = useState(today)
  const [dueDate, setDueDate] = useState(today)
  const [helpEnabled, setHelpEnabled] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([request<User[]>('/students', token), request<Assignment[]>('/assignments', token), request<Report[]>('/reports', token)])
      .then(([nextStudents, nextAssignments, nextReports]) => {
        if (active) { setStudents(nextStudents); setAssignments(nextAssignments); setReports(nextReports) }
      }).catch((reason: unknown) => { if (active) setError(message(reason)) })
    return () => { active = false }
  }, [token])

  const refresh = async () => {
    const [nextStudents, nextAssignments, nextReports] = await Promise.all([
      request<User[]>('/students', token), request<Assignment[]>('/assignments', token), request<Report[]>('/reports', token),
    ])
    setStudents(nextStudents); setAssignments(nextAssignments); setReports(nextReports)
  }
  const addStudent = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      await request<User>('/students', token, { name, username, password })
      setName(''); setUsername(''); setPassword('')
      await refresh()
      setError('')
    } catch (reason) { setError(message(reason)) } finally { setBusy(false) }
  }
  const addAssignment = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      await request<Assignment>('/assignments', token, { title, studentIds, subtopicId, difficulty, questionCount, startDate, dueDate, helpEnabled })
      setTitle('')
      await refresh()
      setError('')
    } catch (reason) { setError(message(reason)) } finally { setBusy(false) }
  }

  return (
    <Stack spacing={3}>
      <Typography component="h2" variant="h5">Teacher dashboard</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack component="form" spacing={2} onSubmit={(event) => void addStudent(event)}>
          <Typography component="h3" variant="h6">Add student</Typography>
          <TextField label="Student name" value={name} onChange={(event) => setName(event.target.value)} required />
          <TextField label="Student username" value={username} onChange={(event) => setUsername(event.target.value)} required />
          <TextField label="Student password (12-128 characters)" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          <Typography variant="body2">Share the credentials securely. No invitation email is sent.</Typography>
          <Button type="submit" variant="contained" disabled={busy}>Create student</Button>
        </Stack>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack component="form" spacing={2} onSubmit={(event) => void addAssignment(event)}>
          <Typography component="h3" variant="h6">Create assignment</Typography>
          <TextField label="Assignment title" value={title} onChange={(event) => setTitle(event.target.value)} required />
          <fieldset><legend>Students</legend>
            {students.map((student) => <FormControlLabel key={student.id} label={student.name}
              control={<Checkbox checked={studentIds.includes(student.id)} onChange={(event) => setStudentIds(event.target.checked ? [...studentIds, student.id] : studentIds.filter((id) => id !== student.id))} />} />)}
            {!students.length && <Typography>Add a student first.</Typography>}
          </fieldset>
          <label>Subtopic{' '}<select value={subtopicId} onChange={(event) => setSubtopicId(event.target.value)}>
            <option value="one-step">One-step equations</option><option value="two-step">Two-step equations</option>
            <option value="brackets">Equations with brackets</option><option value="both-sides">Variables on both sides</option>
          </select></label>
          <label>Difficulty{' '}<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select></label>
          <TextField label="Question count" type="number" value={questionCount} onChange={(event) => setQuestionCount(Number(event.target.value))} slotProps={{ htmlInput: { min: 1, max: 20 } }} required />
          <TextField label="Start date (UTC)" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} required />
          <TextField label="Due date (UTC)" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} required />
          <FormControlLabel label="Enable hints" control={<Checkbox checked={helpEnabled} onChange={(event) => setHelpEnabled(event.target.checked)} />} />
          <Button type="submit" variant="contained" disabled={busy || !studentIds.length}>Create assignment</Button>
        </Stack>
      </Paper>
      <Typography component="h3" variant="h6">Assignments</Typography>
      {!assignments.length && <Typography>No assignments yet.</Typography>}
      {assignments.map((assignment) => <Typography key={assignment.id}>{assignment.title}: {assignment.questionCount} questions, due {assignment.dueDate}</Typography>)}
      <Typography component="h3" variant="h6">Class report</Typography>
      {reports.map((row) => <Typography key={row.id}>{row.name}: {row.completed} completed, {row.points} points</Typography>)}
      <Button disabled={busy} onClick={() => void refresh().catch((reason: unknown) => setError(message(reason)))}>Refresh reports</Button>
    </Stack>
  )
}

function Student({ token }: { token: string }) {
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [question, setQuestion] = useState<{ id: string; index: number; data: QuestionResponse } | null>(null)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    request<Assignment[]>('/assignments', token).then((value) => { if (active) setAssignments(value) })
      .catch((reason: unknown) => { if (active) setError(message(reason)) })
    return () => { active = false }
  }, [token])

  const open = async (id: string, index: number) => {
    setBusy(true)
    try {
      const data = await request<QuestionResponse>(`/assignments/${id}/questions/${index}`, token)
      setQuestion({ id, index, data }); setFeedback(''); setError('')
    } catch (reason) { setError(message(reason)) } finally { setBusy(false) }
  }
  const action = async (kind: 'submit' | 'hint' | 'skip', value?: string): Promise<boolean> => {
    if (!question || busy) return false
    setBusy(true)
    try {
      const result = await request<{ lines: Line[]; verdict?: string; hint?: string }>(
        `/assignments/${question.id}/questions/${question.index}/actions`, token, { action: kind, ...(value === undefined ? {} : { value }) },
      )
      setQuestion({ ...question, data: { ...question.data, lines: result.lines } })
      setFeedback(result.hint ?? result.verdict?.replaceAll('_', ' ') ?? '')
      setError('')
      return true
    } catch (reason) { setError(message(reason)); return false } finally { setBusy(false) }
  }

  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h5">Student assignments</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {!assignments.length && <Typography>No assignments yet.</Typography>}
      {!question && assignments.map((assignment) => (
        <Paper key={assignment.id} variant="outlined" sx={{ p: 2 }}>
          <Typography>{assignment.title} - due {assignment.dueDate} UTC</Typography>
          <Button disabled={busy || assignment.startDate > today()} onClick={() => void open(assignment.id, 0)}>
            {assignment.startDate > today() ? `Available ${assignment.startDate}` : 'Open assignment'}
          </Button>
        </Paper>
      ))}
      {question && <>
        <Button onClick={() => { setQuestion(null); setFeedback('') }} disabled={busy}>Back to assignments</Button>
        <Typography component="h3" variant="h6">{question.data.assignment.title} - question {question.index + 1} of {question.data.assignment.questionCount}</Typography>
        <Typography>Solve: {question.data.question.prompt}</Typography>
        <ol>{question.data.lines.map((line, index) => <li key={`${index}:${line.value}`}>{line.value} - {line.verdict.replaceAll('_', ' ')}{line.source === 'skipped' && ' (skipped)'}</li>)}</ol>
        {feedback && <Alert severity="info" role="status">{feedback}</Alert>}
        {question.data.lines.some((line) => line.verdict === 'final_correct') ? <Alert severity="success">Question complete.</Alert> : <>
          <MathInput disabled={busy} onSubmit={(value) => action('submit', value)} />
          <Stack direction="row" spacing={1}>
            {question.data.assignment.helpEnabled && <Button disabled={busy} onClick={() => void action('hint')}>Hint</Button>}
            <Button disabled={busy} onClick={() => void action('skip')}>Skip step</Button>
          </Stack>
        </>}
        <Stack direction="row" spacing={1}>
          <Button disabled={busy || question.index === 0} onClick={() => void open(question.id, question.index - 1)}>Previous</Button>
          <Button disabled={busy || question.index + 1 >= question.data.assignment.questionCount} onClick={() => void open(question.id, question.index + 1)}>Next</Button>
        </Stack>
      </>}
    </Stack>
  )
}
