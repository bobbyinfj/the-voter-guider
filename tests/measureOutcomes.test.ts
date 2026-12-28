import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { ifPickWins, outcomeOf } from '../lib/measureOutcomes'
import outcomes from '../data/measures/outcomes.json'

// Every measure says what happens if Yes wins and if No wins (data/research/measure-builders/outcomes.py),
// in a sentence short enough to read on the Review sheet, with the official source it was written from.
const measures = readdirSync('data/elections')
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => (JSON.parse(readFileSync(`data/elections/${f}`, 'utf8')).measures as { id: string }[]).map((m) => m.id))

test('every measure in every bundle has a Yes and a No outcome, and nothing else does', () => {
  for (const id of measures) {
    const o = outcomeOf(id)
    assert.ok(o, `${id}: no outcome; add it to outcomes.py and rebuild`)
    for (const side of ['yes', 'no'] as const) {
      assert.ok(o[side].trim().length > 10, `${id}: ${side} is empty`)
      assert.ok(o[side].length <= 300, `${id}: ${side} is ${o[side].length} characters; keep it to one short sentence`)
    }
    assert.match(o.source, /^https?:\/\//, `${id}: no source URL`)
  }
  assert.deepEqual(Object.keys(outcomes).sort(), [...measures].sort())
})

test('a pick gets its own side, anything else gets nothing', () => {
  const o = outcomeOf('co26-m-amendment-87')!
  assert.equal(ifPickWins('co26-m-amendment-87', 'YES'), o.yes)
  assert.equal(ifPickWins('co26-m-amendment-87', 'NO'), o.no)
  assert.equal(ifPickWins('co26-m-amendment-87', 'UNSURE'), undefined)
  assert.equal(ifPickWins('co26-m-amendment-87'), undefined)
  assert.equal(ifPickWins('no-such-measure', 'YES'), undefined)
})

// Simplifying sheds qualifiers: "$34.5 million annually … and any additional amount generated each
// year thereafter" is not "up to $34.5 million a year". A summary of a tax that grows must say so.
test('a tax that grows after its first year is never summarized as capped', () => {
  for (const f of readdirSync('data/elections').filter((f) => f.endsWith('.json'))) {
    for (const m of JSON.parse(readFileSync(`data/elections/${f}`, 'utf8')).measures as { id: string; ballot?: { question?: string } }[]) {
      if (!/thereafter|any additional amount|whatever amounts/i.test(m.ballot?.question ?? '')) continue
      const yes = outcomeOf(m.id)!.yes
      assert.match(yes, /more as|grow|after (that|the first year)/i, `${m.id}: the ballot says the amount grows; the Yes summary must too`)
      assert.doesNotMatch(yes, /up to \$[\d.]+ (million|billion) a year/i, `${m.id}: "up to … a year" reads as a cap`)
    }
  }
})
