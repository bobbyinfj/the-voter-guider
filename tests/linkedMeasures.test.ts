import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { linkedGroups, linkedWith } from '../lib/linkedMeasures'

// Linked measures (data/measures/linked.json) name real measures on one ballot, and each says why
const bundles = readdirSync('data/elections')
  .filter((f) => f.endsWith('.json'))
  .map((f) => new Set((JSON.parse(readFileSync(`data/elections/${f}`, 'utf8')).measures as { id: string }[]).map((m) => m.id)))

test('every linked group is two or more measures from one bundle, with a note and a source', () => {
  for (const g of linkedGroups()) {
    assert.ok(g.measures.length >= 2, `${g.note}: a group needs two measures`)
    assert.ok(bundles.some((ids) => g.measures.every((m) => ids.has(m.id))), `${g.measures.map((m) => m.id)}: not all on one ballot`)
    assert.ok(g.note.length > 20 && g.note.length <= 320, `${g.measures[0].id}: keep the note to a sentence or two`)
    assert.match(g.source.url, /^https?:\/\//)
  }
})

test('a measure sees the others in its group, not itself', () => {
  assert.deepEqual(linkedWith('co26-m-proposition-136')[0].others.map((m) => m.id), ['co26-m-amendment-87'])
  assert.deepEqual(linkedWith('ca26-m-prop-40')[0].others.map((m) => m.id), ['ca26-m-prop-41', 'ca26-m-prop-42'])
  assert.deepEqual(linkedWith('co26-m-amendment-81'), [])
})

test('what a No on one linked measure means is short and names that measure', () => {
  for (const g of linkedGroups())
    for (const m of g.measures)
      if (m.ifNo) {
        assert.ok(m.ifNo.startsWith(`With your No on ${m.label.replace(/^(Amendment|Proposition|Prop) /, '')}`), `${m.id}: ${m.ifNo}`)
        assert.ok(m.ifNo.length <= 140, `${m.id}: keep it to one short sentence`)
      }
})
