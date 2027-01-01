const baseUrl = (process.env.HOTEL_LOAD_BASE_URL || 'http://127.0.0.1:5000').replace(/\/$/, '')
const users = 50

async function runSearch(index) {
  const response = await fetch(`${baseUrl}/api/hotel/search`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      checkIn: '2027-01-10',
      checkOut: '2027-01-13',
      adults: 2,
      children: 0,
      roomQuantity: 1,
      seniorCitizen: false,
      pwd: false,
    }),
  })
  if (!response.ok) throw new Error(`Request ${index + 1} returned HTTP ${response.status}`)
  await response.json()
}

const startedAt = Date.now()
const results = await Promise.allSettled(Array.from({ length: users }, (_, index) => runSearch(index)))
const failures = results.filter((result) => result.status === 'rejected')
const elapsed = Date.now() - startedAt

console.log(JSON.stringify({
  target: `${baseUrl}/api/hotel/search`,
  concurrentUsers: users,
  successful: users - failures.length,
  failures: failures.length,
  elapsedMilliseconds: elapsed,
  inventoryErrors: failures.filter((result) => /409/.test(result.reason.message)).length,
}, null, 2))

if (failures.length > 0) process.exitCode = 1
