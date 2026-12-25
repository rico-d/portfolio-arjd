import type {
  IntakeAnalysis,
  IntakeAnswer,
  IntakeDocumentType,
  IntakeSample,
  IntakeTemplate,
  IntakeUsage,
  SavedIntakeDocument,
} from './types'

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = 'Request failed'
    try {
      const body = await response.json() as { message?: string }
      message = body.message || message
    } catch {
      message = response.statusText || message
    }
    throw new Error(message)
  }
  return response.json() as Promise<T>
}

async function readBlob(response: Response): Promise<Blob> {
  if (!response.ok) {
    let message = 'Request failed'
    try {
      const body = await response.json() as { message?: string }
      message = body.message || message
    } catch {
      message = response.statusText || message
    }
    throw new Error(message)
  }
  return response.blob()
}

export async function fetchIntakeSamples(): Promise<IntakeSample[]> {
  const body = await readJson<{ samples: IntakeSample[] }>(await fetch('/api/intake/samples'))
  return body.samples
}

export async function fetchIntakeTemplates(documentType?: IntakeDocumentType): Promise<IntakeTemplate[]> {
  const query = documentType ? `?documentType=${encodeURIComponent(documentType)}` : ''
  const body = await readJson<{ templates: IntakeTemplate[] }>(
    await fetch(`/api/intake/templates${query}`),
  )
  return body.templates
}

export async function createIntakeTemplate(
  name: string,
  documentType: IntakeDocumentType,
  fields: string[],
): Promise<IntakeTemplate> {
  const body = await readJson<{ template: IntakeTemplate }>(await fetch('/api/intake/templates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, documentType, fields }),
  }))
  return body.template
}

export async function deleteIntakeTemplate(id: string): Promise<void> {
  const response = await fetch(`/api/intake/templates/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!response.ok) {
    await readJson<unknown>(response)
  }
}

export async function analyzeIntake(
  documents: File[],
  documentType: 'auto' | IntakeDocumentType,
  fieldsToFind: string[],
  templateId = '',
): Promise<IntakeAnalysis[]> {
  const formData = new FormData()
  documents.forEach((document) => formData.append('documents', document))
  formData.append('documentType', documentType)
  formData.append('fieldsToFind', JSON.stringify(fieldsToFind))
  if (templateId) formData.append('templateId', templateId)

  const body = await readJson<{ analyses: IntakeAnalysis[] }>(await fetch('/api/intake/analyze', {
    method: 'POST',
    body: formData,
  }))
  return body.analyses
}

export async function fetchIntakeAnalyses(): Promise<IntakeAnalysis[]> {
  const body = await readJson<{ analyses: IntakeAnalysis[] }>(await fetch('/api/intake/analyses'))
  return body.analyses
}

export async function fetchIntakeAnalysis(id: string): Promise<IntakeAnalysis> {
  const body = await readJson<{ analysis: IntakeAnalysis }>(
    await fetch(`/api/intake/analyses/${encodeURIComponent(id)}`),
  )
  return body.analysis
}

export async function updateIntakeAnalysis(
  id: string,
  version: number,
  corrections: Array<{ index: number; value: string }>,
  documentType?: 'auto' | IntakeDocumentType,
): Promise<IntakeAnalysis> {
  const body = await readJson<{ analysis: IntakeAnalysis }>(
    await fetch(`/api/intake/analyses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version, corrections, documentType }),
    }),
  )
  return body.analysis
}

export async function askIntakeQuestion(id: string, question: string): Promise<IntakeAnswer> {
  return readJson<IntakeAnswer>(await fetch(
    `/api/intake/analyses/${encodeURIComponent(id)}/questions`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    },
  ))
}

export async function exportIntakeAnalysis(
  id: string,
  format: 'pdf' | 'json' | 'csv',
): Promise<Blob> {
  return readBlob(await fetch(
    `/api/intake/analyses/${encodeURIComponent(id)}/export/${format}`,
  ))
}

export async function saveIntakeAnalysis(
  id: string,
  format: 'pdf' | 'json' | 'csv' = 'pdf',
): Promise<SavedIntakeDocument> {
  const body = await readJson<{ document: SavedIntakeDocument }>(
    await fetch(`/api/intake/analyses/${encodeURIComponent(id)}/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ format }),
    }),
  )
  return body.document
}

export async function fetchIntakeDocuments(): Promise<SavedIntakeDocument[]> {
  const body = await readJson<{ documents: SavedIntakeDocument[] }>(
    await fetch('/api/intake/documents'),
  )
  return body.documents
}

export async function downloadIntakeDocument(id: string): Promise<Blob> {
  return readBlob(await fetch(`/api/intake/documents/${encodeURIComponent(id)}/download`))
}

export async function deleteIntakeDocument(id: string): Promise<void> {
  const response = await fetch(`/api/intake/documents/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!response.ok) await readJson<unknown>(response)
}

export async function deleteIntakeAnalysis(id: string): Promise<void> {
  const response = await fetch(`/api/intake/analyses/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!response.ok) await readJson<unknown>(response)
}

export async function fetchIntakeUsage(): Promise<IntakeUsage> {
  return readJson<IntakeUsage>(await fetch('/api/intake/usage'))
}
