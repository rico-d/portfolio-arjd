const fs = require('node:fs')
const path = require('node:path')
const { Pool } = require('pg')

async function migrate(connectionString = process.env.HOTEL_DATABASE_URL) {
  if (!connectionString) throw new Error('HOTEL_DATABASE_URL is required.')
  const pool = new Pool({ connectionString })
  const directory = path.join(__dirname, 'migrations')
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS hotel_schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)
    const files = fs.readdirSync(directory).filter((file) => file.endsWith('.sql')).sort()
    for (const filename of files) {
      const existing = await pool.query(
        'SELECT 1 FROM hotel_schema_migrations WHERE filename = $1',
        [filename],
      )
      if (existing.rowCount) continue
      const sql = fs.readFileSync(path.join(directory, filename), 'utf8')
      await pool.query('BEGIN')
      try {
        await pool.query(sql)
        await pool.query(
          'INSERT INTO hotel_schema_migrations (filename) VALUES ($1)',
          [filename],
        )
        await pool.query('COMMIT')
      } catch (error) {
        await pool.query('ROLLBACK')
        throw error
      }
    }
  } finally {
    await pool.end()
  }
}

if (require.main === module) {
  migrate().then(() => {
    console.log('Rico’s Hotel migrations completed.')
  }).catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}

module.exports = { migrate }
