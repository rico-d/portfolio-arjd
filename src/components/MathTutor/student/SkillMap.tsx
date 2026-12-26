import { Button, Paper, Stack, Typography } from '@mui/material'
import { skillMap } from '../skills'
import type { Subtopic, SubtopicId, WorkbookProgress } from '../types'

interface Props {
  progress: WorkbookProgress
  studentId: string
  subtopics: readonly Subtopic[]
  onTextbook: (id: SubtopicId) => void
  onPractice: (id: SubtopicId) => void
  onCheckIn: () => void
}

export default function SkillMap({ progress, studentId, subtopics, onTextbook, onPractice, onCheckIn }: Props) {
  const title = (id: SubtopicId) => {
    const topic = subtopics.find((item) => item.id === id)
    if (!topic) throw new Error('A skill has no matching subtopic.')
    return topic.title
  }
  return (
    <section aria-label="Skill map">
      <Stack spacing={2}>
        <Typography component="h3" variant="h5">Skill map</Typography>
        <Typography>Prerequisites are met at Proficient or above. You can practise any subtopic.</Typography>
        <Button variant="contained" onClick={onCheckIn}>Start or review check-in</Button>
        {skillMap(progress, studentId).map((skill) => (
          <Paper key={skill.id} variant="outlined" sx={{ p: 2 }}>
            <Typography component="h4" fontWeight={700}>{title(skill.id)}</Typography>
            <Typography>Mastery: {skill.mastery.level} ({Math.round(skill.mastery.probability * 100)}%, {skill.mastery.questions} observations)</Typography>
            <Typography>Prerequisites: {skill.prerequisites.length ? skill.prerequisites.map(title).join(', ') : 'None'}</Typography>
            <Typography>{skill.eligible ? 'Eligible for recommendations' : 'Prerequisites not yet met'}</Typography>
            <Button onClick={() => onTextbook(skill.id)}>Read lesson</Button>
            <Button onClick={() => onPractice(skill.id)}>Practice</Button>
          </Paper>
        ))}
      </Stack>
    </section>
  )
}
