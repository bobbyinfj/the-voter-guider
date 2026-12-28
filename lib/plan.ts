import { isMeasure, levelOf, quickFacts, type BallotItem, type BallotSection, type ChoiceValue } from '@/components/ballot/ballot'
import { glossaryForItem } from './glossary'
import { ifPickWins } from './measureOutcomes'
import { durationOf } from './duration'
import { stakesOf } from '@/components/ballot/stakes'
import type { Stakes } from './stakes'
import { linkedWith } from './linkedMeasures'
import { evaluationMeets, raceExtrasOf, type JudgeEvaluation } from './profile'
import affectsData from '../data/measures/affects.json'

// Priority groups for the ballot (BallotTracker's "Short on time?" switch): every contest in one of
// three groups by a written rule that never looks at topic or side (explained on /how-we-score),
// in ballot order within each group, the order a voter fills in the paper ballot:
//   Worth a closer look: ballot measures, which change the law directly, then contested local
//     races, where fewer voters decide.
//   A few minutes: contested state and federal races.
//   Quick calls: one candidate (the vote can't change who wins), and retention questions where the
//     state's evaluation found the judge meets standards (voters almost always keep them).
export type Tier = 'look' | 'minutes' | 'quick'

export interface Affects {
  who: 'everyone' | 'some'
  text: string
  source: string
}

export interface PlanRow {
  item: BallotItem
  tier: Tier
  // Short facts behind the placement, shown small
  reasons: string[]
  stakes: Stakes | null
  affects: Affects | null
  // On some ballots only (a district race): ask "is it on yours?" right there, not up front
  somePlaces: boolean
}

const AFFECTS = affectsData.measures as Record<string, Affects>

export const affectsOf = (measureId: string): Affects | null => AFFECTS[measureId] ?? null

// Sourced in data/glossary/offices.json (co-judge-retention, ca-justice-retention)
const KEPT: Record<string, string> = {
  co: 'Colorado voters kept 99.2% of judges from 1990 to 2025',
  ca: 'California voters have kept justices in 794 of 797 votes since 1934',
}

const local = (item: BallotItem) => !['state', 'federal'].includes(levelOf(item))

export function planRow(item: BallotItem & { districtType?: string | null }, badges?: Record<string, unknown[]>): PlanRow {
  const base = { item, stakes: null, affects: null, somePlaces: !!item.districtType }
  if (!isMeasure(item) && item.office?.candidates.length === 1) {
    // Nothing to decide, so no need to ask whether it's on your ballot
    return { ...base, tier: 'quick', reasons: ['Only one candidate: your vote won’t change who wins'], somePlaces: false }
  }
  if (item.type === 'retention') {
    const found = raceExtrasOf(item.metadata)?.evaluation
    const evaluation = found && found.kind !== 'biography' ? (found as JudgeEvaluation) : null
    const kept = KEPT[item.id.slice(0, 2)]
    if (evaluation && !evaluationMeets(evaluation)) return { ...base, tier: 'look', reasons: [`${evaluation.by}: ${evaluation.recommendation}`] }
    return { ...base, tier: 'quick', reasons: [...(evaluation ? [`${evaluation.by}: ${evaluation.recommendation}`] : []), ...(kept ? [kept] : [])] }
  }
  if (isMeasure(item)) {
    const reasons = [
      ...quickFacts(item).map((f) => f.label),
      ...linkedWith(item.id).map(({ others }) => `Decide with ${others.map((m) => m.label).join(' and ')}`),
    ]
    return { ...base, tier: 'look', reasons, stakes: stakesOf(item, badges), affects: AFFECTS[item.id] ?? null }
  }
  return local(item)
    ? { ...base, tier: 'look', reasons: ['Local race: fewer voters decide it, so yours counts for more'] }
    : { ...base, tier: 'minutes', reasons: [] }
}

export const TIERS: { tier: Tier; title: string; about: string }[] = [
  { tier: 'look', title: '1. Worth a closer look', about: 'Ballot measures, which change the law directly, and contested local races, where fewer voters decide. In ballot order.' },
  { tier: 'minutes', title: '2. A few minutes', about: 'Contested state and federal races. In ballot order.' },
  { tier: 'quick', title: '3. Quick calls', about: 'Only one candidate, so your vote won’t change who wins, and judges the state’s evaluation found meet standards.' },
]

// Rows in each group, in ballot order
export function planFor(items: BallotItem[], badges?: Record<string, Record<string, unknown[]>> | null): { tier: Tier; rows: PlanRow[] }[] {
  const rows = items.map((item) => planRow(item, badges?.[item.id]))
  return TIERS.map(({ tier }) => ({ tier, rows: rows.filter((r) => r.tier === tier) }))
}

// The ballot's sections regrouped under the three headings (empty groups left out), each with a
// line saying what's in it
export function planSections(sections: BallotSection[], badges?: Record<string, Record<string, unknown[]>> | null): BallotSection[] {
  return planFor(
    sections.flatMap((s) => s.items),
    badges,
  )
    .filter(({ rows }) => rows.length > 0)
    .map(({ tier, rows }) => {
      const { title, about } = TIERS.find((t) => t.tier === tier)!
      return { key: `plan-${tier}`, label: title, subsection: about, items: rows.map((r) => r.item) }
    })
}

// A period after a lone capital ("U.S.") doesn't end the sentence
const firstSentence = (text: string) => text.match(/^.+?(?<!\b[A-Z])[.!?](?=\s|$)/)?.[0] ?? text

// The few lines under a contest on "My decisions" (the Review sheet) and in the text download:
// for a measure, what your pick does if it wins, who it affects, the vote it needs and what it
// depends on; for a race, what the job is and, with one candidate, that the vote can't change who
// wins. Each line is our summary or an official fact, sourced where it's first shown.
export function impactLines(item: BallotItem, choice?: ChoiceValue): string[] {
  const row = planRow(item)
  if (isMeasure(item)) {
    const wins = ifPickWins(item.id, choice?.selection)
    return [
      ...(wins ? [`If it wins: ${wins}`] : []),
      ...(row.affects ? [`${row.affects.who === 'everyone' ? 'Affects everyone' : 'Affects some people'}: ${row.affects.text}`] : []),
      ...(durationOf(item.id) ? [`How long: ${durationOf(item.id)!.label}`] : []),
      ...row.reasons,
    ].slice(0, 4)
  }
  const office = glossaryForItem(item)
  return [
    ...(office && !office.measures?.length ? [firstSentence(office.plain)] : []),
    ...row.reasons.filter((r) => !r.startsWith('Local race')),
  ].slice(0, 4)
}
