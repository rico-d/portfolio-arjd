const assert = require('node:assert/strict')
const { test } = require('node:test')

test('PostgreSQL hotel integration is skipped when HOTEL_TEST_DATABASE_URL is not configured', { skip: !process.env.HOTEL_TEST_DATABASE_URL }, async () => {
  assert.ok(process.env.HOTEL_TEST_DATABASE_URL)
  const { migrate } = require('../db/hotel/migrate')
  await migrate(process.env.HOTEL_TEST_DATABASE_URL)
  assert.ok(true)
})
