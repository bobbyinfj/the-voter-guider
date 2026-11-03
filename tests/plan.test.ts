import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { impactLines, planFor, planRow, planSections } from '../lib/plan'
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

test('groups keep ballot order, and linked measures say so instead of moving', () => {
  const ids = ['co26-m-amendment-84', 'co26-m-amendment-87', 'co26-m-proposition-132', 'co26-m-proposition-136']
  const look = planFor(ids.map(measure)).find((t) => t.tier === 'look')!.rows
  assert.deepEqual(look.map((r) => r.item.id), ids)
  assert.ok(look[3].reasons.includes('Decide with Amendment 87'))
})

test('planSections regroups the ballot under the three headings, leaving out empty ones', () => {
  const sections = planSections([
    { key: 'county', label: 'County', items: [race('co26-larimer-sheriff'), race('co26-larimer-commissioner-1')] },
    { key: 'state', label: 'State', items: [measure('co26-m-amendment-87'), race('co26-governor')] },
  ])
  assert.deepEqual(sections.map((s) => [s.label, s.items.map((i) => i.id)]), [
    ['1. Worth a closer look', ['co26-larimer-commissioner-1-race', 'co26-m-amendment-87']],
    ['2. A few minutes', ['co26-governor-race']],
    ['3. Quick calls', ['co26-larimer-sheriff-race']],
  ])
})

test('My decisions: a few lines under each contest on what it does', () => {
  const m87 = impactLines(measure('co26-m-amendment-87'), { selection: 'NO', status: 'decided' })
  assert.match(m87[0], /^If it wins: The constitution keeps requiring one flat income tax rate/)
  assert.ok(m87.some((l) => l.startsWith('Affects everyone: Every income tax filer')))
  assert.ok(m87.includes('Decide with Proposition 136'))
  assert.ok(impactLines(measure('co26-m-amendment-84')).includes('Needs 55%'))
  assert.ok(m87.length <= 4)
  const sheriff = impactLines(race('co26-larimer-sheriff'))
  assert.ok(sheriff.some((l) => /won’t change who wins/.test(l)))
  assert.ok(!impactLines(race('co26-larimer-commissioner-1')).some((l) => l.startsWith('Local race')))
})
