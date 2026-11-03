import { isMeasure, levelOf, quickFacts, type BallotItem } from '@/components/ballot/ballot'
import { stakesOf } from '@/components/ballot/stakes'
import type { Stakes } from './stakes'
import { linkedWith } from './linkedMeasures'
import { evaluationMeets, raceExtrasOf, type JudgeEvaluation } from './profile'
import affectsData from '../data/measures/affects.json'

// "Plan your ballot" (/elections/[id]/plan): every contest sorted by where a voter's time goes
// furthest, by a written rule that never looks at topic or side (spelled out on the page):
//   Quick calls: one candidate (the vote can't change who wins), and retention questions where the
//     state's evaluation found the judge meets standards (voters almost always keep them).
//   Worth a closer look: ballot measures, which change the law directly (highest stakes grade first,
//     lib/stakes.ts, with linked measures kept together), then contested local races, where fewer
//     voters decide.
//   A few minutes: contested state and federal races.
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
  { tier: 'look', title: 'Worth a closer look', about: 'Ballot measures change the law directly, biggest stakes first. Then local races, where fewer voters decide.' },
  { tier: 'minutes', title: 'A few minutes', about: 'Contested state and federal races.' },
  { tier: 'quick', title: 'Quick calls', about: 'Only one candidate, or judges the state’s evaluation found meet standards.' },
]

// Rows in each tier, in the order to take them: measures by stakes score (ties keep ballot order),
// each linked measure pulled up beside the first of its group, then local races; other tiers keep
// ballot order
export function planFor(items: BallotItem[], badges?: Record<string, Record<string, unknown[]>> | null): { tier: Tier; rows: PlanRow[] }[] {
  const rows = items.map((item) => planRow(item, badges?.[item.id]))
  return TIERS.map(({ tier }) => {
    const inTier = rows.filter((r) => r.tier === tier)
    if (tier !== 'look') return { tier, rows: inTier }
    const measures = inTier.filter((r) => isMeasure(r.item) && r.item.type !== 'retention').sort((a, b) => (b.stakes?.score ?? 0) - (a.stakes?.score ?? 0))
    const ordered: PlanRow[] = []
    for (const row of measures) {
      if (ordered.includes(row)) continue
      ordered.push(row)
      for (const { others } of linkedWith(row.item.id)) {
        for (const other of others) {
          const partner = measures.find((r) => r.item.id === other.id)
          if (partner && !ordered.includes(partner)) ordered.push(partner)
        }
      }
    }
    return { tier, rows: [...ordered, ...inTier.filter((r) => !measures.includes(r))] }
  })
}
