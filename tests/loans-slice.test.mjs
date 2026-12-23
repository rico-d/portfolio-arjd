import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)

async function read(relativePath) {
  return readFile(new URL(relativePath, root), 'utf8')
}

test('App registers the /loans route', async () => {
  const app = await read('src/App.tsx')
  assert.match(app, /path="\/loans"/)
  assert.match(app, /element={<Loans \/>}/)
})

test('Home navigation includes a Loans link', async () => {
  const home = await read('src/pages/Home.tsx')
  assert.match(home, /navigate\('\/loans'\)/)
  assert.match(home, />\s*Loans\s*<\//)
})

test('Loans page exposes the server-backed workflow', async () => {
  const loans = await read('src/pages/Loans.tsx')
  assert.match(loans, /Loan Origination/)
  assert.match(loans, /fetchLoans/)
  assert.match(loans, /fetchLoanUsers/)
  assert.match(loans, /performLoanAction/)
  assert.match(loans, /calculateMonthlyPaymentMinor/)
  assert.match(loans, /Edit draft/)
  assert.match(loans, /Withdraw application/)
  assert.match(loans, /Status timeline/)
  assert.match(loans, /Document checklist/)
  assert.match(loans, /Information requested/)
  assert.match(loans, /Search queue/)
  assert.match(loans, /Age in status/)
  assert.match(loans, /Completeness checklist/)
  assert.match(loans, /Internal notes/)
  assert.match(loans, /Fixed-rule risk panel/)
  assert.match(loans, /Recommend approve with conditions/)
  assert.match(loans, /Send back to Loan Officer/)
  assert.match(loans, /Approval review packet/)
  assert.match(loans, /sendBackToUnderwriter/)
  assert.match(loans, /clearCondition/)
  assert.match(loans, /approvalLimitMinor/)
  assert.match(loans, /Approval conditions/)
  assert.match(loans, /Loan settings/)
  assert.match(loans, /Loan audit log/)
  assert.match(loans, /Reset demo/)
  assert.match(loans, /OVERDUE ITEMS/)
  assert.match(loans, /APPROVAL RATE/)
  assert.match(loans, /dashboardStatusFilter/)
  assert.match(loans, /escapeCsvCell/)
})
