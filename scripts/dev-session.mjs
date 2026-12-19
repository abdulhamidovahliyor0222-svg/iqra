/**
 * Create a throwaway session row for live verification.
 *
 * Writes the token to `.dev-session` (gitignored) and prints the SQL that inserts its SHA-256, which
 * is what a v4-format session row holds. The token never reaches the terminal, so it never reaches a
 * log or a transcript; the row is deleted by `scripts/dev-session.mjs --delete` afterwards.
 */
import { randomBytes, createHash } from 'node:crypto'
import { writeFileSync, readFileSync } from 'node:fs'

const file = new URL('../.dev-session', import.meta.url)
const email = process.argv[3] || process.env.IQRA_QA_EMAIL || ''
if (!email) {
  console.error('usage: node scripts/dev-session.mjs [--delete] <account-email>')
  process.exit(1)
}

if (process.argv[2] === '--delete') {
  const token = readFileSync(file, 'utf8').trim()
  const hash = createHash('sha256').update(token).digest('hex')
  console.log(`DELETE FROM sessions WHERE token = '${hash}';`)
  process.exit(0)
}

const token = randomBytes(32).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
writeFileSync(file, token, { mode: 0o600 })
const hash = createHash('sha256').update(token).digest('hex')
const expires = Date.now() + 2 * 60 * 60 * 1000
console.log(
  `INSERT OR REPLACE INTO sessions (token, user_id, expires_at, created_at) SELECT '${hash}', id, ${expires}, ${Date.now()} FROM users WHERE email = '${email}';`,
)
