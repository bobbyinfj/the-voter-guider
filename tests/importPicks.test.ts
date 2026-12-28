import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPicks, PICKS_HEADER } from '../components/ballot/importPicks'
import type { BallotItem } from '../components/ballot/ballot'

// Picks an AI chat lists at the end of a "Copy for an AI" session, read back against the real
// Colorado ballot (nothing saves without the voter confirming each one)
const bundle = JSON.parse(readFileSync('data/elections/co-general-2026-11-03.json', 'utf8'))
const items: BallotItem[] = [
  ...bundle.measures.map((m: { id: string; number: string; title: string; type: string; ballot?: unknown }) => ({ id: m.id, number: m.number, title: m.title, type: m.type, metadata: { ballot: m.ballot } })),
  ...bundle.offices.map((o: { id: string; title: string; ballot?: unknown; candidates: { name: string }[] }) => ({
    id: `${o.id}-race`, title: o.title, type: 'candidate', metadata: { ballot: o.ballot },
    office: { id: o.id, candidates: o.candidates.map((c, i) => ({ id: String(i), name: c.name, party: null, incumbent: false })) },
  })),
]

test('reads contest, choice, how sure and why, in the format Copy for an AI asks for', () => {
  const { picks, unmatched } = readPicks(
    [
      'Sure! Here are your picks.',
      PICKS_HEADER,
      '- Amendment 87 (CONSTITUTIONAL): No (decided) — keeps the flat tax',
      '- **Proposition 136**: Yes (leaning)',
      '3. Larimer County Commissioner, District 1: Stephen Fowler (decided) - protest vote',
      'County Treasurer: Olson',
      'Ballot Issue 1A: No (leaning)',
      'Amendment 99: Yes',
      'County Sheriff: Somebody Else',
    ].join('\n'),
    items,
  )
  const got = Object.fromEntries(picks.map((p) => [p.item.id, [p.selection, p.status, p.why ?? '']]))
  assert.deepEqual(got['co26-m-amendment-87'], ['NO', 'decided', 'keeps the flat tax'])
  assert.deepEqual(got['co26-m-proposition-136'], ['YES', 'tentative', ''])
  assert.deepEqual(got['co26-larimer-commissioner-1-race'], ['Stephen Fowler', 'decided', 'protest vote'])
  assert.deepEqual(got['co26-larimer-treasurer-race'], ['Steve Olson', 'decided', ''])
  assert.deepEqual(got['co26-m-larimer-1a'], ['NO', 'tentative', ''])
  assert.deepEqual(unmatched, ['Amendment 99: Yes', 'County Sheriff: Somebody Else'])
})

test('chatter before the list is ignored, and a contest is read once', () => {
  const { picks, unmatched } = readPicks(`Note: these are tentative.\n${PICKS_HEADER}\nAmendment 84: No\nAmendment 84: Yes`, items)
  assert.equal(picks.length, 1)
  assert.equal(picks[0].selection, 'NO')
  assert.deepEqual(unmatched, [])
})
