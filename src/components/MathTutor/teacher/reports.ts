import { assignmentStatus, questionKey, studentSessions } from '../assignments'
import { generateQuestion } from '../content/questions'
import { calculateMastery } from '../engine/mastery'
import { skillMap } from '../skills'
import type { DemoClass, QuestionRequest, Subtopic, WorkbookLine, WorkbookProgress } from '../types'

export type ReportName = 'activity' | 'insights' | 'mastery' | 'tasks' | 'skills'
export type ReportCell = string | number
export interface ReportTable {
  columns: string[]
  rows: ReportCell[][]
}

interface QuestionRecord {
  studentId: string
  request: QuestionRequest
  lines: WorkbookLine[]
  complete: boolean
}

function records(progress: WorkbookProgress): QuestionRecord[] {
  const result: QuestionRecord[] = []
  for (const track of progress.adaptive) {
    for (const session of track.sessions) {
      for (const attempt of session.attempts) {
        result.push({ studentId: track.studentId, request: attempt.request, lines: attempt.lines, complete: attempt.lines.some((line) => line.verdict === 'final_correct') })
      }
    }
  }
  for (const assignment of progress.assignments) {
    for (const work of assignment.work) {
      for (const request of assignment.questions) {
        const lines = work.questions[questionKey(request)]
        if (lines) result.push({ studentId: work.studentId, request, lines, complete: lines.some((line) => line.verdict === 'final_correct') })
      }
      for (const session of Object.values(work.sessions)) {
        if (!session) continue
        for (const attempt of session.attempts) {
          result.push({ studentId: work.studentId, request: attempt.request, lines: attempt.lines, complete: attempt.lines.some((line) => line.verdict === 'final_correct') })
        }
      }
    }
  }
  for (const checkIn of progress.checkIns) {
    for (const answer of checkIn.answers) {
      result.push({ studentId: checkIn.studentId, request: answer.request, lines: [answer.line], complete: true })
    }
  }
  return result
}

export function buildReport(name: ReportName, demoClass: DemoClass, subtopics: readonly Subtopic[], progress: WorkbookProgress): ReportTable {
  const allRecords = records(progress)
  if (name === 'activity') {
    return {
      columns: ['Student', 'Question records with working', 'Completed question records', 'Incorrect lines', 'Skipped lines'],
      rows: demoClass.students.map((student) => {
        const items = allRecords.filter((record) => record.studentId === student.id)
        const lines = items.flatMap((item) => item.lines)
        return [
          student.name,
          items.filter((item) => item.lines.length > 0).length,
          items.filter((item) => item.complete).length,
          lines.filter((line) => line.verdict === 'incorrect').length,
          lines.filter((line) => line.source === 'skipped').length,
        ]
      }),
    }
  }
  if (name === 'insights') {
    const groups = new Map<string, { topic: string; question: string; line: string; count: number; students: Set<string> }>()
    for (const record of allRecords) {
      const student = demoClass.students.find((item) => item.id === record.studentId)
      const topic = subtopics.find((item) => item.id === record.request.subtopicId)
      if (!student || !topic) continue
      const question = generateQuestion(record.request).prompt
      for (const line of record.lines) {
        if (line.verdict !== 'incorrect') continue
        const key = JSON.stringify([topic.id, question, line.value])
        const group = groups.get(key) ?? { topic: topic.title, question, line: line.value, count: 0, students: new Set<string>() }
        group.count++
        group.students.add(student.id)
        groups.set(key, group)
      }
    }
    return {
      columns: ['Subtopic', 'Question', 'Incorrect step', 'Occurrences', 'Students'],
      rows: [...groups.values()].sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic) || a.question.localeCompare(b.question) || a.line.localeCompare(b.line))
        .map((group) => [group.topic, group.question, group.line, group.count, group.students.size]),
    }
  }
  if (name === 'mastery') {
    return {
      columns: ['Subtopic', 'Student', 'Estimated mastery (%)', 'Level', 'Mastery observations', 'Hard questions'],
      rows: subtopics.flatMap((topic) => demoClass.students.map((student) => {
        const mastery = calculateMastery(studentSessions(progress, student.id, topic.id))
        return [topic.title, student.name, Math.round(mastery.probability * 100), mastery.level, mastery.questions, mastery.hardQuestions]
      })),
    }
  }
  if (name === 'skills') {
    return {
      columns: ['Student', 'Subtopic', 'Mastery level', 'Prerequisites', 'Recommendation eligibility', 'Latest check-in answer'],
      rows: demoClass.students.flatMap((student) => {
        const latest = progress.checkIns.filter((checkIn) => checkIn.studentId === student.id).at(-1)
        return skillMap(progress, student.id).map((skill) => {
          const topic = subtopics.find((item) => item.id === skill.id)
          if (!topic) throw new Error('A skill has no matching subtopic.')
          const prerequisites = skill.prerequisites.map((id) => {
            const prerequisite = subtopics.find((item) => item.id === id)
            if (!prerequisite) throw new Error('A prerequisite has no matching subtopic.')
            return prerequisite.title
          }).join('; ')
          const answer = latest?.answers.find((item) => item.request.subtopicId === skill.id)
          return [student.name, topic.title, skill.mastery.level, prerequisites || 'None', skill.eligible ? 'Eligible' : 'Prerequisites not met', answer ? (answer.line.verdict === 'final_correct' ? 'Correct' : 'Incorrect') : 'Not answered']
        })
      }),
    }
  }
  return {
    columns: ['Assignment', 'Type', 'Student', 'Start date', 'Due date', 'Status'],
    rows: progress.assignments.flatMap((assignment) => assignment.studentIds.map((id) => {
      const student = demoClass.students.find((item) => item.id === id)
      if (!student) throw new Error('An assignment refers to an unknown student.')
      return [assignment.title, assignment.mode, student.name, assignment.startDate, assignment.dueDate, assignmentStatus(progress, assignment, id)]
    })),
  }
}

export function reportCsv(report: ReportTable): string {
  return [report.columns, ...report.rows].map((row) => row.map((value) => {
    let text = String(value)
    if (typeof value === 'string' && (/^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text))) text = `'${text}`
    return `"${text.replace(/"/g, '""')}"`
  }).join(',')).join('\r\n')
}
