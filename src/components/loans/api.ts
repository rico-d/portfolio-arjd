import type {
  CreateLoanPayload,
  LoanApplication,
  LoanConfig,
  LoanCompletenessChecklistItem,
  LoanDashboard,
  LoanSettingsPayload,
  LoanSettingsResponse,
  LoanUser,
  UpdateLoanPayload,
} from './types'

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

export async function fetchLoanConfig(): Promise<LoanConfig> {
  const response = await apiFetch('/api/loans/config')
  return readJson(response) as Promise<LoanConfig>
}

export async function fetchLoanSettings(actor: LoanUser): Promise<LoanSettingsResponse> {
  const response = await apiFetch('/api/loans/settings', { headers: headers(actor) })
  return readJson(response) as Promise<LoanSettingsResponse>
}

export async function updateLoanSettings(
  actor: LoanUser,
  version: number,
  settings: LoanSettingsPayload,
): Promise<LoanSettingsResponse> {
  const response = await apiFetch('/api/loans/settings', {
    method: 'PATCH',
    headers: headers(actor),
    body: JSON.stringify({ ...settings, version }),
  })
  return readJson(response) as Promise<LoanSettingsResponse>
}

export async function fetchLoanDashboard(actor: LoanUser): Promise<LoanDashboard> {
  const response = await apiFetch('/api/loans/dashboard', { headers: headers(actor) })
  return readJson(response) as Promise<LoanDashboard>
}

export async function resetLoanDemo(actor: LoanUser): Promise<LoanSettingsResponse> {
  const response = await apiFetch('/api/loans/reset', {
    method: 'POST',
    headers: headers(actor),
  })
  return readJson(response) as Promise<LoanSettingsResponse>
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

export async function updateLoan(
  actor: LoanUser,
  applicationId: string,
  version: number,
  payload: UpdateLoanPayload,
): Promise<LoanApplication> {
  const response = await apiFetch(`/api/loans/${applicationId}`, {
    method: 'PATCH',
    headers: headers(actor),
    body: JSON.stringify({ ...payload, version }),
  })
  return readJson(response) as Promise<LoanApplication>
}

export async function deleteLoan(actor: LoanUser, applicationId: string, version: number): Promise<void> {
  const response = await apiFetch(`/api/loans/${applicationId}`, {
    method: 'DELETE',
    headers: headers(actor),
    body: JSON.stringify({ version }),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: 'Request failed' })) as { message?: string }
    throw new Error(body.message || 'Request failed')
  }
}

export async function uploadLoanDocument(
  actor: LoanUser,
  applicationId: string,
  version: number,
  documentType: 'identity' | 'income' | 'debt',
  document: File,
): Promise<LoanApplication> {
  const formData = new FormData()
  formData.append('version', String(version))
  formData.append('documentType', documentType)
  formData.append('document', document)

  const response = await apiFetch(`/api/loans/${applicationId}/documents`, {
    method: 'POST',
    headers: {
      'x-loan-user-id': actor.id,
      'x-loan-role': actor.role,
    },
    body: formData,
  })
  return readJson(response) as Promise<LoanApplication>
}

export async function updateLoanCompleteness(
  actor: LoanUser,
  applicationId: string,
  version: number,
  checklist: LoanCompletenessChecklistItem[],
): Promise<LoanApplication> {
  const response = await apiFetch(`/api/loans/${applicationId}/completeness`, {
    method: 'PATCH',
    headers: headers(actor),
    body: JSON.stringify({ version, checklist }),
  })
  return readJson(response) as Promise<LoanApplication>
}

export async function updateLoanFinancials(
  actor: LoanUser,
  applicationId: string,
  version: number,
  monthlyDebtsMinor: number,
): Promise<LoanApplication> {
  const response = await apiFetch(`/api/loans/${applicationId}/financials`, {
    method: 'PATCH',
    headers: headers(actor),
    body: JSON.stringify({ version, monthlyDebtsMinor }),
  })
  return readJson(response) as Promise<LoanApplication>
}

export async function addLoanNote(
  actor: LoanUser,
  applicationId: string,
  version: number,
  note: string,
): Promise<LoanApplication> {
  const response = await apiFetch(`/api/loans/${applicationId}/notes`, {
    method: 'POST',
    headers: headers(actor),
    body: JSON.stringify({ version, note }),
  })
  return readJson(response) as Promise<LoanApplication>
}

export async function performLoanAction(
  actor: LoanUser,
  applicationId: string,
  action: string,
  version: number,
  reason = '',
  details: { conditions?: string[]; conditionId?: string } = {},
): Promise<LoanApplication> {
  const response = await apiFetch(`/api/loans/${applicationId}/actions`, {
    method: 'POST',
    headers: headers(actor),
    body: JSON.stringify({ action, version, reason, ...details }),
  })
  return readJson(response) as Promise<LoanApplication>
}
