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

test('Loans page is empty and exposes no workflow actions', async () => {
  const loans = await read('src/pages/Loans.tsx')
  assert.match(loans, /Loan Origination/)
  assert.match(loans, /Loan application tools will appear here/)

  for (const forbiddenAction of ['submit', 'withdraw', 'verify', 'approve', 'decline', 'disburse']) {
    assert.doesNotMatch(loans, new RegExp(forbiddenAction, 'i'))
  }
})
