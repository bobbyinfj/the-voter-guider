import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { planFor, planRow } from '../lib/plan'
import type { BallotItem } from '../components/ballot/ballot'

// The planning list's rule (lib/plan.ts), on the Colorado bundle's real contests
const bundle = JSON.parse(readFileSync('data/elections/co-general-2026-11-03.json', 'utf8'))
const measure = (id: string): BallotItem => {
  const m = bundle.measures.find((x: { id: string }) => x.id === id)
  return { id: m.id, number: m.number, title: m.title, type: m.type, metadata: { level: m.level, passes: m.passes, ballot: m.ballot } }
}
const race = (id: string, districtType?: string): BallotItem & { districtType?: string } => {
  const o = bundle.offices.find((x: { id: string }) => x.id === id)
  return { id: `${o.id}-race`, title: o.title, type: 'candidate', metadata: { level: o.level }, districtType, office: { id: o.id, candidates: o.candidates.map((c: { name: string }, i: number) => ({ id: String(i), name: c.name, party: null, incumbent: false })) } }
}

test('one candidate is a quick call, and says the vote won’t change who wins', () => {
  const row = planRow(race('co26-larimer-sheriff'))
  assert.equal(row.tier, 'quick')
  assert.match(row.reasons[0], /won’t change who wins/)
})

test('measures and local races are worth a closer look; state and federal races take a few minutes', () => {
  assert.equal(planRow(measure('co26-m-amendment-84')).tier, 'look')
  assert.equal(planRow(race('co26-larimer-commissioner-1')).tier, 'look')
  assert.equal(planRow(race('co26-governor')).tier, 'minutes')
  assert.ok(planRow(measure('co26-m-amendment-84')).reasons.includes('Needs 55%'))
  assert.equal(planRow(measure('co26-m-amendment-87')).affects?.who, 'everyone')
})

test('a district race asks whether it is on your ballot', () => {
  assert.equal(planRow(race('co26-senate-15', 'state-senate')).somePlaces, true)
  assert.equal(planRow(race('co26-governor')).somePlaces, false)
})

test('linked measures sit together, whatever their stakes', () => {
  const items = ['co26-m-proposition-136', 'co26-m-amendment-84', 'co26-m-amendment-87', 'co26-m-proposition-132'].map(measure)
  const look = planFor(items).find((t) => t.tier === 'look')!.rows.map((r) => r.item.id)
  const i = look.indexOf('co26-m-amendment-87')
  assert.equal(Math.abs(look.indexOf('co26-m-proposition-136') - i), 1, look.join(', '))
})
