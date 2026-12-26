import type { MouseEvent } from 'react'
import { Button, Container, Paper, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { createLocalMathTutorService } from '../../components/MathTutor/services/localMathTutorService'
import MathTutorApi from '../../components/MathTutor/MathTutorApi'
import StudentHome from '../../components/MathTutor/student/StudentHome'
import TeacherDashboard from '../../components/MathTutor/teacher/TeacherDashboard'
import './MathTutor.scss'

type DemoRole = 'student' | 'teacher'

const service = createLocalMathTutorService()

export default function MathTutor() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  if (import.meta.env.VITE_MATH_TUTOR_API === 'true') return <MathTutorApi />
  const role: DemoRole = searchParams.get('role') === 'teacher' ? 'teacher' : 'student'

  const selectRole = (_event: MouseEvent<HTMLElement>, nextRole: DemoRole | null) => {
    if (!nextRole) return

    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('role', nextRole)
    setSearchParams(nextParams)
  }

  return (
    <main className="math-tutor">
      <div className="math-tutor__masthead">
        <header className="math-tutor__header">
          <Container maxWidth="lg" className="math-tutor__header-content">
            <div className="math-tutor__brand" aria-label="Math Tutor">
              <span className="math-tutor__brand-mark" aria-hidden="true">M</span>
              <Typography component="span" className="math-tutor__brand-name">Math Tutor</Typography>
            </div>
            <Button className="math-tutor__portfolio-link" onClick={() => navigate('/')}>Portfolio</Button>
            <Typography component="p" className="math-tutor__demo-label">
              Demo only - fictional sample experience
            </Typography>
          </Container>
        </header>

        <Container maxWidth="lg" className="math-tutor__hero">
          <Stack className="math-tutor__intro" spacing={1}>
            <Typography component="p" className="math-tutor__eyebrow">LEARN · PRACTICE · GROW</Typography>
            <Typography component="h1" className="math-tutor__title">
              <span>Math</span> Tutor
            </Typography>
            <Typography component="p" className="math-tutor__subtitle">
              A focused workspace for learning and teaching mathematics.
            </Typography>
          </Stack>
          <div className="math-tutor__equation-card" aria-hidden="true">
            <span className="math-tutor__equation-label">A little progress, one step at a time</span>
            <span className="math-tutor__equation-line">2x + 3 = 11</span>
            <span className="math-tutor__equation-line math-tutor__equation-line--muted">2x = 8</span>
            <span className="math-tutor__equation-answer">x = 4</span>
            <span className="math-tutor__equation-spark">+</span>
          </div>
        </Container>
      </div>

      <Container maxWidth="lg" className="math-tutor__content">
        <Paper className="math-tutor__panel" elevation={0}>
          <Stack className="math-tutor__role-control" spacing={1.5}>
            <Typography component="h2" className="math-tutor__section-title">
              Role switch (demo)
            </Typography>
            <ToggleButtonGroup
              aria-label="Role switch (demo)"
              exclusive
              value={role}
              onChange={selectRole}
              size="small"
            >
              <ToggleButton value="student" aria-label="Student">
                Student
              </ToggleButton>
              <ToggleButton value="teacher" aria-label="Teacher">
                Teacher
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>

          {role === 'student' ? (
            <StudentHome service={service} />
          ) : (
            <TeacherDashboard service={service} />
          )}
        </Paper>
      </Container>
    </main>
  )
}
