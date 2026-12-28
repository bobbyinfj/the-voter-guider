import { test } from 'node:test'
import assert from 'node:assert/strict'
import { askAboutContestUrl, askAboutQuoteUrl } from '../lib/askContest'

const promptOf = (url: string) => decodeURIComponent(new URL(url).searchParams.get('q')!)

test('Ask Claude about a contest: its ballot text and choices, a neutral request, no pick asked for', () => {
  const prompt = promptOf(
    askAboutContestUrl({ election: '2026 General Election — Fort Collins, CO', contest: 'Proposition 136', text: 'Shall there be a change…?', choices: ['Yes', 'No'], measure: true }),
  )
  assert.ok(prompt.includes('"Proposition 136" on my ballot for the 2026 General Election — Fort Collins, CO'))
  assert.ok(prompt.includes('The ballot says: "Shall there be a change…?"'))
  assert.ok(prompt.includes('The choices are: Yes / No.'))
  assert.ok(prompt.includes("don't tell me how to vote"))
  assert.ok(prompt.includes('before-and-after example'))
})

test('a race asks about the office and candidates; long ballot text is cut short', () => {
  const race = promptOf(askAboutContestUrl({ contest: 'County Sheriff', choices: ['Ann Lee (Dem)'], measure: false }))
  assert.ok(race.includes('what this office does'))
  assert.ok(!race.includes('The ballot says'))
  const long = promptOf(askAboutContestUrl({ contest: '1A', text: 'X'.repeat(5000), choices: [], measure: true }))
  assert.ok(long.length < 2000)
})

test('Ask Claude about a quote carries the quote, who said it and its source', () => {
  const prompt = promptOf(askAboutQuoteUrl({ who: 'Kenneth Forsythe', contest: 'County Clerk and Recorder', quote: 'national influence on election data', source: 'https://example.test/q' }))
  assert.ok(prompt.startsWith('Kenneth Forsythe, a candidate for County Clerk and Recorder, said: "national influence on election data" (source: https://example.test/q).'))
  assert.ok(prompt.includes("don't tell me how to vote"))
})
