import type { IntakeApplication, IntakeCase, IntakeSample } from './types'

async function readJson(response: Response): Promise<unknown> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: 'Request failed' })) as { message?: string }
    throw new Error(body.message || 'Request failed')
  }
  return response.json()
}

export async function fetchIntakeSamples(): Promise<IntakeSample[]> {
  const response = await fetch('/api/intake/samples')
  const body = await readJson(response) as { samples: IntakeSample[] }
  return body.samples
}

export async function analyzeIntake(application: IntakeApplication, document: File): Promise<IntakeCase> {
  const formData = new FormData()
  formData.append('application', JSON.stringify(application))
  formData.append('document', document)

  const response = await fetch('/api/intake/analyze', {
    method: 'POST',
    body: formData,
  })
  return readJson(response) as Promise<IntakeCase>
}

export async function fetchIntakeCase(publicId: string): Promise<IntakeCase> {
  const response = await fetch(`/api/intake/cases/${encodeURIComponent(publicId)}`)
  return readJson(response) as Promise<IntakeCase>
}

export async function patchIntakeCase(publicId: string, corrections: Record<string, unknown>, confirm = false): Promise<IntakeCase> {
  const response = await fetch(`/api/intake/cases/${encodeURIComponent(publicId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ corrections, confirm }),
  })
  return readJson(response) as Promise<IntakeCase>
}
