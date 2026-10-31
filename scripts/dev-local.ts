// Run the site locally with no database server: an in-process Postgres (PGlite) kept under
// .local/, migrated, seeded from data/ the same way production is, and `next dev` pointed at it.
//
//   npm run dev:local              # database, seed (when data/ changed), then next dev
//   npm run dev:local -- --reset   # start again from an empty database
//   npm run dev:local -- --no-next # database only; prints the DATABASE_URL to use
//
// The shared Neon database is unreachable from here by construction: DATABASE_URL is set by this
// script and handed to the seed and to `next dev` explicitly, and an environment variable beats
// .env.local in both Next and dotenv, so a production URL sitting there is never read.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

const ROOT = process.cwd()
const DATA_DIR = path.join(ROOT, '.local', 'pglite')
const DB_PORT = 54329
const DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`
// Everything the seed reads; a change to any of it re-seeds on the next start
const SEED_INPUTS = ['prisma/seed.ts', 'lib/comparisons.ts', 'data/elections', 'data/issues', 'data/stances', 'data/quizzes', 'data/enrichment', 'data/comparisons', 'data/maps']

const args = new Set(process.argv.slice(2))

async function main() {
  if (args.has('--reset')) {
    await rm(DATA_DIR, { recursive: true, force: true })
    console.log('Reset: removed', path.relative(ROOT, DATA_DIR))
  }
  await mkdir(DATA_DIR, { recursive: true })

  const db = await PGlite.create({ dataDir: DATA_DIR })
  await migrate(db)

  // PGlite has one connection; the socket server queues the pool's statements onto it
  const server = new PGLiteSocketServer({ db, port: DB_PORT, host: '127.0.0.1', maxConnections: 20 })
  await server.start()
  console.log(`Local database   ${DATABASE_URL}`)

  await seedIfChanged(db)

  const shutdown = async () => {
    await server.stop()
    await db.close()
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)

  if (args.has('--no-next')) {
    console.log(`\n--no-next: start the app yourself with DATABASE_URL=${DATABASE_URL}`)
    return
  }
  const next = spawn('npx', ['next', 'dev'], { stdio: 'inherit', env: { ...process.env, DATABASE_URL } })
  next.on('exit', () => void shutdown())
}

// Apply each committed migration once, in order, recorded in a table of our own (the database
// persists, so a migration added later applies on top)
async function migrate(db: PGlite) {
  await db.exec(`CREATE TABLE IF NOT EXISTS "_local_migrations" ("name" text PRIMARY KEY)`)
  const applied = new Set((await db.query<{ name: string }>(`SELECT "name" FROM "_local_migrations"`)).rows.map((r) => r.name))
  const dir = path.join(ROOT, 'prisma', 'migrations')
  const names = (await readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort()
  for (const name of names) {
    if (applied.has(name)) continue
    await db.exec(await readFile(path.join(dir, name, 'migration.sql'), 'utf8'))
    await db.query(`INSERT INTO "_local_migrations" ("name") VALUES ($1)`, [name])
    console.log('Applied migration', name)
  }
}

// `npm run seed` against the local database, skipped when nothing it reads has changed since the
// last seed (so switching branches picks up that branch's data, and a plain restart is quick)
async function seedIfChanged(db: PGlite) {
  await db.exec(`CREATE TABLE IF NOT EXISTS "_local_seed" ("hash" text NOT NULL)`)
  const hash = await inputsHash()
  const last = (await db.query<{ hash: string }>(`SELECT "hash" FROM "_local_seed" LIMIT 1`)).rows[0]?.hash
  if (last === hash) {
    console.log('Seed             up to date with data/')
    return
  }
  console.log('Seeding from data/ (a minute or two the first time)...')
  await new Promise<void>((resolve, reject) => {
    const seed = spawn('npx', ['tsx', 'prisma/seed.ts'], { stdio: 'inherit', env: { ...process.env, DATABASE_URL } })
    seed.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`Seed failed (exit ${code})`))))
  })
  await db.exec(`DELETE FROM "_local_seed"`)
  await db.query(`INSERT INTO "_local_seed" ("hash") VALUES ($1)`, [hash])
}

async function inputsHash(): Promise<string> {
  const hash = createHash('sha256')
  const files: string[] = []
  const walk = async (rel: string) => {
    const full = path.join(ROOT, rel)
    const entries = await readdir(full, { withFileTypes: true }).catch(() => null)
    if (!entries) return files.push(rel)
    for (const e of entries) await walk(path.join(rel, e.name))
  }
  for (const input of SEED_INPUTS) await walk(input)
  for (const file of files.sort()) {
    hash.update(file)
    hash.update(await readFile(path.join(ROOT, file)).catch(() => Buffer.alloc(0)))
  }
  return hash.digest('hex')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
