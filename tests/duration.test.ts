import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import data from '../data/measures/duration.json'

// A stated duration is quoted from the ballot text; "No end date" only where the ballot names none
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')
const END_WORDS = /until|expir|sunset|for (?:up to )?(?:about )?(?:\w+ )?years|through \d{4}|one-time|permanent/i

test('every duration is backed by the measure’s ballot text', () => {
  const questions = new Map<string, string>()
  for (const f of readdirSync('data/elections').filter((f) => f.endsWith('.json')))
    for (const m of JSON.parse(readFileSync(`data/elections/${f}`, 'utf8')).measures as { id: string; ballot?: { question?: string } }[])
      questions.set(m.id, m.ballot?.question ?? '')
  for (const [id, d] of Object.entries(data.measures) as [string, { label: string; quote?: string }][]) {
    const q = questions.get(id)
    assert.ok(q, `${id}: no such measure`)
    if (d.quote) assert.ok(norm(q).includes(norm(d.quote)), `${id}: "${d.quote}" isn't in its ballot text`)
    else assert.ok(!END_WORDS.test(q) && d.label === 'No end date', `${id}: the ballot text mentions how long it lasts, so quote it`)
  }
})
