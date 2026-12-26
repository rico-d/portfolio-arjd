import { useEffect, useState } from 'react'
import { Alert, Button, Checkbox, FormControlLabel, Paper, Stack, TextField, Typography } from '@mui/material'
import { assignmentStatus, questionKey, today } from '../assignments'
import type { MathTutorService } from '../services/MathTutorService'
import type { Assignment, DemoClass, MasteryTarget, Question, QuestionRequest, Subtopic, SubtopicId, WorkbookProgress } from '../types'
import TeacherReports from './TeacherReports'

interface Data {
  demoClass: DemoClass
  subtopics: readonly Subtopic[]
  questions: Question[]
  progress: WorkbookProgress
}

export default function TeacherDashboard({ service }: { service: MathTutorService }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [busy, setBusy] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [showReports, setShowReports] = useState(false)
  const [title, setTitle] = useState('')
  const [mode, setMode] = useState<'custom' | 'adaptive'>('adaptive')
  const [studentIds, setStudentIds] = useState<string[]>([])
  const [subtopicIds, setSubtopicIds] = useState<SubtopicId[]>([])
  const [questionIds, setQuestionIds] = useState<string[]>([])
  const [startDate, setStartDate] = useState(today)
  const [dueDate, setDueDate] = useState(today)
  const [target, setTarget] = useState<MasteryTarget>('proficient')
  const [helpEnabled, setHelpEnabled] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([service.getClass(), service.getSubtopics(), service.loadProgress()])
      .then(async ([demoClass, subtopics, saved]) => {
        const requests: QuestionRequest[] = subtopics.flatMap((topic) => [
          { subtopicId: topic.id, difficulty: 'easy', seed: 0 },
          { subtopicId: topic.id, difficulty: 'medium', seed: 1 },
        ])
        const questions = await Promise.all(requests.map((request) => service.getQuestion(request)))
        if (!active) return
        setData({ demoClass, subtopics, questions, progress: saved.progress })
        setStudentIds(demoClass.students.map((student) => student.id))
        setWarning(saved.warning ?? '')
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load the teacher dashboard.') })
    return () => { active = false }
  }, [service])

  const toggle = <T,>(values: T[], value: T): T[] => values.includes(value) ? values.filter((item) => item !== value) : [...values, value]

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!data || busy) return
    if (!title.trim() || !studentIds.length || !startDate || !dueDate || startDate > dueDate
      || (mode === 'adaptive' ? !subtopicIds.length : !questionIds.length)) {
      setError('Enter a title, valid dates, at least one student, and at least one subtopic or question.')
      return
    }
    setBusy(true)
    try {
      const current = await service.loadProgress()
      const assignment: Assignment = {
        id: crypto.randomUUID(),
        title: title.trim(),
        mode,
        studentIds,
        startDate,
        dueDate,
        helpEnabled,
        target,
        subtopicIds: mode === 'adaptive' ? subtopicIds : [],
        questions: mode === 'custom' ? data.questions.filter((question) => questionIds.includes(questionKey(question)))
          .map(({ subtopicId, difficulty, seed }) => ({ subtopicId, difficulty, seed })) : [],
        work: [],
      }
      const saved = await service.saveProgress({ ...current.progress, assignments: [...current.progress.assignments, assignment] })
      setData({ ...data, progress: saved.progress })
      setWarning(saved.warning ?? current.warning ?? '')
      setError('')
      setTitle('')
      setShowForm(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the assignment.')
    } finally {
      setBusy(false)
    }
  }

  if (!data) return <section className="math-workbook">{error ? <Alert severity="error">{error}</Alert> : 'Loading teacher dashboard...'}</section>

  if (showReports) return <TeacherReports demoClass={data.demoClass} subtopics={data.subtopics} progress={data.progress} warning={warning} onBack={() => setShowReports(false)} />

  return (
    <section className="math-workbook" aria-label="Teacher dashboard">
      <Stack spacing={2}>
        <Typography component="h2" variant="h5" fontWeight={700}>Teacher dashboard</Typography>
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography component="h3" variant="h6">{data.demoClass.name}</Typography>
          <Typography>{data.demoClass.students.length} fictional students</Typography>
          <Button onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancel assignment' : 'Assign practice'}</Button>
          <Button onClick={() => setShowReports(true)}>View reports</Button>
        </Paper>
        {warning && <Alert severity="warning">{warning}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        {showForm && (
          <Paper component="form" variant="outlined" sx={{ p: 2 }} onSubmit={(event) => void submit(event)}>
            <Stack spacing={2}>
              <Typography component="h3" variant="h6">Create assignment</Typography>
              <TextField label="Assignment title" value={title} onChange={(event) => setTitle(event.target.value)} inputProps={{ maxLength: 100 }} required />
              <label>Practice type{' '}
                <select value={mode} onChange={(event) => setMode(event.target.value === 'custom' ? 'custom' : 'adaptive')}>
                  <option value="adaptive">Adaptive</option><option value="custom">Custom questions</option>
                </select>
              </label>
              <fieldset><legend>Assign to</legend>
                <FormControlLabel control={<Checkbox checked={studentIds.length === data.demoClass.students.length} onChange={(event) => setStudentIds(event.target.checked ? data.demoClass.students.map((student) => student.id) : [])} />} label="Entire class" />
                {data.demoClass.students.map((student) => (
                  <FormControlLabel key={student.id} control={<Checkbox checked={studentIds.includes(student.id)} onChange={() => setStudentIds(toggle(studentIds, student.id))} />} label={student.name} />
                ))}
              </fieldset>
              {mode === 'adaptive' ? (
                <>
                  <fieldset><legend>Subtopics</legend>
                    {data.subtopics.map((topic) => <FormControlLabel key={topic.id} control={<Checkbox checked={subtopicIds.includes(topic.id)} onChange={() => setSubtopicIds(toggle(subtopicIds, topic.id))} />} label={topic.title} />)}
                  </fieldset>
                  <label>Target mastery{' '}
                    <select value={target} onChange={(event) => {
                      const value = event.target.value
                      if (value === 'developing' || value === 'proficient' || value === 'mastered') setTarget(value)
                    }}>
                      <option value="developing">Developing</option><option value="proficient">Proficient</option><option value="mastered">Mastered</option>
                    </select>
                  </label>
                </>
              ) : (
                <fieldset><legend>Questions</legend>
                  {data.questions.map((question) => <FormControlLabel key={question.id} control={<Checkbox checked={questionIds.includes(questionKey(question))} onChange={() => setQuestionIds(toggle(questionIds, questionKey(question)))} />} label={`${question.prompt} (${question.subtopicId}, ${question.difficulty})`} />)}
                </fieldset>
              )}
              <TextField label="Start date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} required />
              <TextField label="Due date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} required />
              <FormControlLabel control={<Checkbox checked={helpEnabled} onChange={(event) => setHelpEnabled(event.target.checked)} />} label="Enable hints and lessons" />
              <Button type="submit" variant="contained" disabled={busy}>Create assignment</Button>
            </Stack>
          </Paper>
        )}
        <Typography component="h3" variant="h6">Assignments and results</Typography>
        {data.progress.assignments.length === 0 && <Typography>No assignments yet.</Typography>}
        {data.progress.assignments.map((assignment) => (
          <Paper key={assignment.id} variant="outlined" sx={{ p: 2 }}>
            <Typography fontWeight={700}>{assignment.title} - {assignment.mode}</Typography>
            <Typography>Starts {assignment.startDate}; due {assignment.dueDate}</Typography>
            {assignment.studentIds.map((id) => (
              <Typography key={id}>{data.demoClass.students.find((student) => student.id === id)?.name}: {assignmentStatus(data.progress, assignment, id)}</Typography>
            ))}
          </Paper>
        ))}
      </Stack>
    </section>
  )
}
