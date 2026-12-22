import type { CreateLoanPayload, LoanApplication, LoanUser } from './types'

async function readJson(response: Response): Promise<unknown> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: 'Request failed' })) as { message?: string }
    throw new Error(body.message || 'Request failed')
  }
  return response.json()
}

function headers(actor: LoanUser): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'x-loan-user-id': actor.id,
    'x-loan-role': actor.role,
  }
}

async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(input, init)
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'Unable to reach the loan service')
  }
}

export async function fetchLoanUsers(): Promise<LoanUser[]> {
  const response = await apiFetch('/api/loans/demo-users')
  return readJson(response) as Promise<LoanUser[]>
}

export async function fetchLoans(actor: LoanUser): Promise<LoanApplication[]> {
  const response = await apiFetch('/api/loans', { headers: headers(actor) })
  return readJson(response) as Promise<LoanApplication[]>
}

export async function createLoan(actor: LoanUser, payload: CreateLoanPayload): Promise<LoanApplication> {
  const response = await apiFetch('/api/loans', {
    method: 'POST',
    headers: headers(actor),
    body: JSON.stringify(payload),
  })
  return readJson(response) as Promise<LoanApplication>
}

export async function performLoanAction(
  actor: LoanUser,
  applicationId: string,
  action: string,
  version: number,
  reason = '',
): Promise<LoanApplication> {
  const response = await apiFetch(`/api/loans/${applicationId}/actions`, {
    method: 'POST',
    headers: headers(actor),
    body: JSON.stringify({ action, version, reason }),
  })
  return readJson(response) as Promise<LoanApplication>
}
