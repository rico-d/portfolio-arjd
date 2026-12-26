import { useEffect, useState } from 'react'
import { Alert, Button, Paper, Stack, Typography } from '@mui/material'
import { useSearchParams } from 'react-router-dom'
import { assignmentStatus, today } from '../assignments'
import { pointsForStudent } from '../points'
import type { MathTutorService } from '../services/MathTutorService'
import type { DemoClass, Subtopic, SubtopicId, WorkbookProgress } from '../types'
import AssignedTask from './AssignedTask'
import CheckIn from './CheckIn'
import SkillMap from './SkillMap'
import Textbook from './Textbook'
import Workbook from './Workbook'

export default function StudentHome({ service }: { service: MathTutorService }) {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState<{ demoClass: DemoClass; subtopics: readonly Subtopic[]; progress: WorkbookProgress } | null>(null)
  const [warning, setWarning] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([service.getClass(), service.getSubtopics(), service.loadProgress()]).then(([demoClass, subtopics, saved]) => {
      if (!active) return
      setData({ demoClass, subtopics, progress: saved.progress })
      setWarning(saved.warning ?? '')
    }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load student tasks.') })
    return () => { active = false }
  }, [service])

  if (!data) return <section className="math-workbook">{error ? <Alert severity="error">{error}</Alert> : 'Loading student tasks...'}</section>
  const student = data.demoClass.students.find((item) => item.id === params.get('student')) ?? data.demoClass.students[0]
  if (!student) return <Alert severity="error">No demo students are available.</Alert>
  const tasks = data.progress.assignments.filter((assignment) => assignment.studentIds.includes(student.id))
  const taskId = params.get('task')
  const task = tasks.find((assignment) => assignment.id === taskId)
  const selectedView = params.get('view')
  const view = selectedView === 'textbook' || selectedView === 'skills' || selectedView === 'check-in' ? selectedView : 'workbook'
  const selectedTopic = data.subtopics.find((item) => item.id === params.get('topic')) ?? data.subtopics[0]
  const points = pointsForStudent(data.progress, student.id)
  const navigate = (studentId: string, assignmentId?: string) => {
    const next = new URLSearchParams(params)
    next.set('student', studentId)
    if (assignmentId) next.set('task', assignmentId)
    else next.delete('task')
    setParams(next)
  }
  const navigateView = (nextView: 'workbook' | 'textbook' | 'skills' | 'check-in', topicId?: SubtopicId) => {
    const next = new URLSearchParams(params)
    next.set('student', student.id)
    next.set('view', nextView)
    next.delete('task')
    next.delete('question')
    next.delete('session')
    if (topicId) next.set('topic', topicId)
    if (nextView === 'workbook' && topicId) next.set('mode', 'adaptive')
    setParams(next)
  }

  return (
    <section className="math-workbook" aria-label="Student home">
      <Stack spacing={2}>
        <Typography component="h2" variant="h5" fontWeight={700}>Student home</Typography>
        <label>Demo student{' '}
          <select value={student.id} onChange={(event) => navigate(event.target.value)}>
            {data.demoClass.students.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <Typography aria-live="polite">Points this week: {points.thisWeek} (total: {points.total})</Typography>
        <Typography variant="body2">Points are earned for newly completed adaptive and assigned questions. Check-ins, anonymous sample practice and earlier completed work are not scored.</Typography>
        <nav aria-label="Student sections">
          <Button aria-pressed={view === 'workbook'} onClick={() => navigateView('workbook')}>Practice and tasks</Button>
          <Button aria-pressed={view === 'textbook'} onClick={() => navigateView('textbook')}>Textbook</Button>
          <Button aria-pressed={view === 'skills' || view === 'check-in'} onClick={() => navigateView('skills')}>Skills</Button>
        </nav>
        {warning && <Alert severity="warning">{warning}</Alert>}
        {taskId && !task && <Alert severity="warning">This assignment is not available for the selected student.</Alert>}
        {task && task.startDate <= today() ? (
          <AssignedTask
            key={`${student.id}:${task.id}`}
            service={service}
            studentId={student.id}
            assignment={task}
            progress={data.progress}
            onSaved={(progress, nextWarning) => { setData({ ...data, progress }); setWarning(nextWarning ?? '') }}
            onBack={() => navigate(student.id)}
          />
        ) : view === 'textbook' ? (
          selectedTopic
            ? <Textbook service={service} subtopics={data.subtopics} topicId={selectedTopic.id} onSelect={(id) => navigateView('textbook', id)} onPractice={(id) => navigateView('workbook', id)} />
            : <Alert severity="error">No textbook subtopics are available.</Alert>
        ) : view === 'skills' ? (
          <SkillMap progress={data.progress} studentId={student.id} subtopics={data.subtopics} onTextbook={(id) => navigateView('textbook', id)} onPractice={(id) => navigateView('workbook', id)} onCheckIn={() => navigateView('check-in')} />
        ) : view === 'check-in' ? (
          <CheckIn key={student.id} service={service} studentId={student.id} subtopics={data.subtopics} progress={data.progress} onSaved={(progress, nextWarning) => { setData({ ...data, progress }); setWarning(nextWarning ?? '') }} onBack={() => navigateView('skills')} onPractice={(id) => navigateView('workbook', id)} />
        ) : (
          <>
            <Typography component="h3" variant="h6">Assigned tasks</Typography>
            {tasks.length === 0 && <Typography>No assigned tasks for {student.name}.</Typography>}
            {tasks.map((assignment) => {
              const locked = assignment.startDate > today()
              return (
                <Paper key={assignment.id} variant="outlined" sx={{ p: 2 }}>
                  <Typography fontWeight={700}>{assignment.title} - {assignment.mode}</Typography>
                  <Typography>Starts {assignment.startDate}; due {assignment.dueDate}</Typography>
                  <Typography>Status: {assignmentStatus(data.progress, assignment, student.id)}{assignment.dueDate < today() ? ' (past due)' : ''}</Typography>
                  <Button disabled={locked} onClick={() => navigate(student.id, assignment.id)}>
                    {locked ? 'Available on start date' : 'Open assignment'}
                  </Button>
                </Paper>
              )
            })}
            <Workbook service={service} onProgressChange={(progress, nextWarning) => { setData({ ...data, progress }); setWarning(nextWarning ?? '') }} />
          </>
        )}
      </Stack>
    </section>
  )
}
