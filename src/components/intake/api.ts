import type {
  IntakeApplication, IntakeAuditCase, IntakeCase, IntakeDocument, IntakeSample,
  IntakeSettings, IntakeUser,
} from './types'

const DEMO_LOAN_OFFICER_ID = '000000000000000000000002'

async function readJson(response: Response): Promise<unknown> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: 'Request failed' })) as { message?: string }
    throw new Error(body.message || 'Request failed')
  }

  return response.json()
}

async function readBlob(response: Response): Promise<Blob> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: 'Request failed' })) as { message?: string }
    throw new Error(body.message || 'Request failed')
  }
  return response.blob()
}

export async function fetchIntakeSamples(): Promise<IntakeSample[]> {
  const response = await fetch('/api/intake/samples')
  const body = await readJson(response) as { samples: IntakeSample[] }
  return body.samples
}

export async function fetchIntakeUsers(): Promise<IntakeUser[]> {
  const response = await fetch('/api/intake/demo-users')
  return readJson(response) as Promise<IntakeUser[]>
}

export async function analyzeIntake(
  application: IntakeApplication,
  document: File,
  actorId = DEMO_LOAN_OFFICER_ID,
): Promise<IntakeCase> {
  const formData = new FormData()
  formData.append('application', JSON.stringify(application))
  formData.append('document', document)

  const response = await fetch('/api/intake/analyze', {
    method: 'POST',
    headers: { 'x-loan-user-id': actorId },
    body: formData,
  })
  return readJson(response) as Promise<IntakeCase>
}

export async function fetchIntakeCase(publicId: string, actorId = DEMO_LOAN_OFFICER_ID): Promise<IntakeCase> {
  const response = await fetch(`/api/intake/cases/${encodeURIComponent(publicId)}`, {
    headers: { 'x-loan-user-id': actorId },
  })
  return readJson(response) as Promise<IntakeCase>
}

export async function fetchIntakeCases(actorId = DEMO_LOAN_OFFICER_ID): Promise<IntakeCase[]> {
  const response = await fetch('/api/intake/cases', {
    headers: { 'x-loan-user-id': actorId },
  })
  return readJson(response) as Promise<IntakeCase[]>
}

export async function saveIntakeDraft(application: IntakeApplication, actorId: string): Promise<IntakeCase> {
  const response = await fetch('/api/intake/cases', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-loan-user-id': actorId,
    },
    body: JSON.stringify({ application }),
  })
  return readJson(response) as Promise<IntakeCase>
}

export async function uploadIntakeDocument(
  publicId: string,
  document: File,
  actorId: string,
): Promise<IntakeCase> {
  const formData = new FormData()
  formData.append('document', document)
  const response = await fetch(`/api/intake/cases/${encodeURIComponent(publicId)}/documents`, {
    method: 'POST',
    headers: { 'x-loan-user-id': actorId },
    body: formData,
  })
  return readJson(response) as Promise<IntakeCase>
}

export async function uploadIntakePackage(
  publicId: string,
  documents: File[],
  documentTypes: Array<'payslip' | 'identity' | 'bank_statement'>,
  actorId: string,
): Promise<IntakeCase> {
  const formData = new FormData()
  for (const document of documents) {
    formData.append('documents', document)
  }
  formData.append('documentTypes', JSON.stringify(documentTypes))

  const response = await fetch(`/api/intake/cases/${encodeURIComponent(publicId)}/documents`, {
    method: 'POST',
    headers: { 'x-loan-user-id': actorId },
    body: formData,
  })
  return readJson(response) as Promise<IntakeCase>
}

export async function performIntakeAction(
  publicId: string,
  action: string,
  actorId: string,
  reason = '',
  details: Record<string, unknown> = {},
): Promise<IntakeCase> {
  const response = await fetch(`/api/intake/cases/${encodeURIComponent(publicId)}/actions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-loan-user-id': actorId,
    },
    body: JSON.stringify({ action, reason, details }),
  })
  return readJson(response) as Promise<IntakeCase>
}

export async function patchIntakeCase(
  publicId: string,
  corrections: Record<string, unknown>,
  confirm = false,
  actorId = DEMO_LOAN_OFFICER_ID,
): Promise<IntakeCase> {
  const response = await fetch(`/api/intake/cases/${encodeURIComponent(publicId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-loan-user-id': actorId,
    },
    body: JSON.stringify({ corrections, confirm }),
  })
  return readJson(response) as Promise<IntakeCase>
}

export async function exportIntakeReport(publicId: string, actorId = DEMO_LOAN_OFFICER_ID): Promise<Blob> {
  const response = await fetch(`/api/intake/cases/${encodeURIComponent(publicId)}/report/download`, {
    headers: { 'x-loan-user-id': actorId },
  })
  return readBlob(response)
}

export async function saveIntakeReport(publicId: string, actorId = DEMO_LOAN_OFFICER_ID): Promise<IntakeDocument> {
  const response = await fetch(`/api/intake/cases/${encodeURIComponent(publicId)}/report/save`, {
    method: 'POST',
    headers: { 'x-loan-user-id': actorId },
  })
  return readJson(response) as Promise<IntakeDocument>
}

export async function fetchIntakeDocuments(
  type: 'all' | 'report' = 'all',
  actorId = DEMO_LOAN_OFFICER_ID,
): Promise<IntakeDocument[]> {
  const response = await fetch(`/api/intake/documents?type=${encodeURIComponent(type)}`, {
    headers: { 'x-loan-user-id': actorId },
  })
  const body = await readJson(response) as { documents: IntakeDocument[] }
  return body.documents
}

export async function fetchIntakeDocument(publicId: string, actorId = DEMO_LOAN_OFFICER_ID): Promise<Blob> {
  const response = await fetch(`/api/intake/documents/${encodeURIComponent(publicId)}/download`, {
    headers: { 'x-loan-user-id': actorId },
  })
  return readBlob(response)
}

export async function fetchIntakeSettings(actorId: string): Promise<{ settings: IntakeSettings; version: number }> {
  const response = await fetch('/api/intake/admin/settings', {
    headers: { 'x-loan-user-id': actorId },
  })
  return readJson(response) as Promise<{ settings: IntakeSettings; version: number }>
}

export async function updateIntakeSettings(
  settings: IntakeSettings,
  version: number,
  actorId: string,
): Promise<{ settings: IntakeSettings; version: number }> {
  const response = await fetch('/api/intake/admin/settings', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-loan-user-id': actorId,
    },
    body: JSON.stringify({ settings, version }),
  })
  return readJson(response) as Promise<{ settings: IntakeSettings; version: number }>
}

export async function fetchIntakeAudit(actorId: string): Promise<IntakeAuditCase[]> {
  const response = await fetch('/api/intake/admin/audit', {
    headers: { 'x-loan-user-id': actorId },
  })
  const body = await readJson(response) as { cases: IntakeAuditCase[] }
  return body.cases
}

export async function fetchIntakeAdminSamples(actorId: string): Promise<IntakeSample[]> {
  const response = await fetch('/api/intake/admin/sample-documents', {
    headers: { 'x-loan-user-id': actorId },
  })
  const body = await readJson(response) as { samples: IntakeSample[] }
  return body.samples
}

export async function updateIntakeAdminSample(
  id: string,
  name: string,
  description: string,
  actorId: string,
): Promise<IntakeSample> {
  const response = await fetch(`/api/intake/admin/sample-documents/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-loan-user-id': actorId,
    },
    body: JSON.stringify({ name, description }),
  })
  const body = await readJson(response) as { sample: IntakeSample }
  return body.sample
}
