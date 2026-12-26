import { useState } from 'react'
import { Alert, Button, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { SAMPLE_REPORT_PROGRESS } from '../content/sampleReports'
import type { DemoClass, Subtopic, WorkbookProgress } from '../types'
import { buildReport, reportCsv } from './reports'
import type { ReportName } from './reports'

interface Props {
  demoClass: DemoClass
  subtopics: readonly Subtopic[]
  progress: WorkbookProgress
  warning?: string
  onBack: () => void
}

export default function TeacherReports({ demoClass, subtopics, progress, warning, onBack }: Props) {
  const [view, setView] = useState<ReportName>('activity')
  const [source, setSource] = useState<'local' | 'sample'>('local')
  const [error, setError] = useState('')
  const report = buildReport(view, demoClass, subtopics, source === 'sample' ? SAMPLE_REPORT_PROGRESS : progress)

  const download = () => {
    try {
      const url = URL.createObjectURL(new Blob([reportCsv(report)], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `math-tutor-${source}-${view}.csv`
      try {
        document.body.appendChild(link)
        link.click()
      } finally {
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not export this report.')
    }
  }

  return (
    <section className="math-workbook" aria-label="Teacher reports">
      <Stack spacing={2}>
        <Button onClick={onBack}>Back to dashboard</Button>
        <Typography component="h2" variant="h5" fontWeight={700}>Reports - {demoClass.name}</Typography>
        <ToggleButtonGroup exclusive size="small" value={source} aria-label="Report data source" onChange={(_event, value: 'local' | 'sample' | null) => { if (value) setSource(value) }}>
          <ToggleButton value="local">Local progress</ToggleButton>
          <ToggleButton value="sample">Sample data</ToggleButton>
        </ToggleButtonGroup>
        {source === 'sample'
          ? <Alert severity="info">Fictional sample report data only. It is separate from your saved progress and is never saved as student work.</Alert>
          : <Alert severity="info">Reports use this browser's saved demo progress, not live student accounts.</Alert>}
        {source === 'local' && warning && <Alert severity="warning">{warning}</Alert>}
        <ToggleButtonGroup exclusive size="small" value={view} aria-label="Report type" onChange={(_event, value: ReportName | null) => { if (value) setView(value) }} sx={{ flexWrap: 'wrap' }}>
          <ToggleButton value="activity">Activity</ToggleButton>
          <ToggleButton value="insights">Insights</ToggleButton>
          <ToggleButton value="mastery">Mastery</ToggleButton>
          <ToggleButton value="tasks">Tasks</ToggleButton>
          <ToggleButton value="skills">Skills</ToggleButton>
        </ToggleButtonGroup>
        {error && <Alert severity="error">{error}</Alert>}
        {(
          <>
            <Typography component="h3" variant="h6">{view[0].toUpperCase() + view.slice(1)}</Typography>
            {view === 'activity' && <Typography variant="body2">Counts are per question record, including assigned, adaptive and diagnostic work. A submitted diagnostic answer is complete even if incorrect. Anonymous sample-practice work is excluded; activity dates are not recorded.</Typography>}
            {view === 'insights' && <Typography variant="body2">Incorrect steps are grouped by subtopic, question and exact entered step. Occurrences may include repeated attempts by one student.</Typography>}
            {view === 'mastery' && <Typography variant="body2">Mastery uses completed adaptive and diagnostic answers. With no observations, the starting estimate is 20%.</Typography>}
            {view === 'tasks' && <Typography variant="body2">Each row is one assigned student. Completion dates are not recorded.</Typography>}
            {view === 'skills' && <Typography variant="body2">A prerequisite is met at Proficient or above. Check-in answers are included in mastery.</Typography>}
            <Button variant="outlined" onClick={download}>Export {view} CSV</Button>
            {report.rows.length === 0 ? <Typography>No data for this report.</Typography> : (
              <TableContainer component={Paper} variant="outlined" role="region" aria-label={`Scrollable ${view} report`} tabIndex={0}>
                <Table size="small" aria-label={`${view} report`}>
                  <TableHead><TableRow>{report.columns.map((column) => <TableCell key={column} component="th" scope="col">{column}</TableCell>)}</TableRow></TableHead>
                  <TableBody>{report.rows.map((row, index) => <TableRow key={index}>{row.map((cell, cellIndex) => <TableCell key={cellIndex}>{cell}</TableCell>)}</TableRow>)}</TableBody>
                </Table>
              </TableContainer>
            )}
          </>
        )}
      </Stack>
    </section>
  )
}
