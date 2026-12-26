import { useEffect, useState } from 'react'
import { Alert, Button, Paper, Stack, Typography } from '@mui/material'
import type { MathTutorService } from '../services/MathTutorService'
import type { Lesson, Subtopic, SubtopicId } from '../types'

interface Props {
  service: MathTutorService
  subtopics: readonly Subtopic[]
  topicId: SubtopicId
  onSelect: (id: SubtopicId) => void
  onPractice: (id: SubtopicId) => void
}

export default function Textbook({ service, subtopics, topicId, onSelect, onPractice }: Props) {
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    service.getLesson(topicId).then((value) => {
      if (active) { setLesson(value); setError('') }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Could not load this lesson.')
    })
    return () => { active = false }
  }, [service, topicId])

  return (
    <section aria-label="Textbook">
      <Stack spacing={2}>
        <Typography component="h3" variant="h5">Textbook</Typography>
        <Typography component="h4" variant="h6">Linear equations</Typography>
        <label>Subtopic{' '}
          <select value={topicId} onChange={(event) => {
            const topic = subtopics.find((item) => item.id === event.target.value)
            if (topic) onSelect(topic.id)
          }}>
            {subtopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
          </select>
        </label>
        {error && <Alert severity="error">{error}</Alert>}
        {!error && lesson?.subtopicId !== topicId && <Typography>Loading lesson...</Typography>}
        {!error && lesson?.subtopicId === topicId && (
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={1}>
              <Typography component="h5" variant="h6">{lesson.title}</Typography>
              <Typography>{lesson.explanation}</Typography>
              <Typography fontWeight={700}>Worked example: {lesson.example.question}</Typography>
              <ol>{lesson.example.steps.map((step) => <li key={step.line}>{step.line} - {step.hint}</li>)}</ol>
              <Button onClick={() => onPractice(topicId)}>Practice this subtopic</Button>
            </Stack>
          </Paper>
        )}
      </Stack>
    </section>
  )
}
