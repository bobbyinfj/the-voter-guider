'use client'

import { createContext, useContext } from 'react'
import { DISTRICT_TYPES, NO_RACE, scopesOf, type DistrictOption, type DistrictSelection, type DistrictType } from '@/lib/districts'
import { affectsOf, planRow } from '@/lib/plan'
import type { BallotItem } from './ballot'

// Small notes that help a voter budget their time (lib/plan.ts), shown in Quick and Expanded view.

// Why a contest sits where it does in the priority groups, in one short line: "Only one candidate:
// your vote won't change who wins", "Decide with Proposition 136", "Local race: …". The vote needed
// is on the heading already, and retention questions have their own intro, so neither repeats here.
export function PlanReason({ item }: { item: BallotItem }) {
  if (item.type === 'retention') return null
  // The vote needed is on the heading, and the group's own heading says why local races are there
  const reasons = planRow(item).reasons.filter((r) => !/^Needs \d+%$/.test(r) && !r.startsWith('Local race'))
  if (!reasons.length) return null
  return <p className="px-3 pt-1 font-sans text-xs text-gray-600 print:hidden">{reasons.join(' · ')}</p>
}

// "Affects everyone: …" / "Affects some people: …", our one-line summary of who a measure reaches
export function AffectsLine({ item }: { item: BallotItem }) {
  const affects = affectsOf(item.id)
  if (!affects) return null
  return (
    <p className="font-sans text-sm leading-snug">
      <span className="font-semibold">{affects.who === 'everyone' ? 'Affects everyone:' : 'Affects some people:'}</span> {affects.text}{' '}
      <a href={affects.source} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-800 underline">
        source
      </a>
    </p>
  )
}

// A district race asks "is it on your ballot?" where it falls on the ballot, not up front. The
// answer goes through the district picker's own handler (ElectionGuide), so it's saved to the URL
// and your guide, and every view, the quiz and the export follow it.
export const DistrictAskContext = createContext<{
  selection: DistrictSelection
  options: DistrictOption[]
  onChange: (type: string, code: string) => void
} | null>(null)

export function DistrictAsk({ item }: { item: BallotItem & { districtType?: string | null; districtCode?: string | null } }) {
  const ask = useContext(DistrictAskContext)
  // Nothing to decide in a race with one candidate, so no need to ask
  if (!ask || (item.type === 'candidate' && item.office?.candidates.length === 1)) return null
  const open = scopesOf({ ...item, districtType: item.districtType ?? null, districtCode: item.districtCode ?? null }).find(([type]) => type !== 'city' && ask.selection[type] === undefined)
  const option = open && ask.options.find((o) => o.type === open[0])
  if (!open || !option) return null
  const [type, code] = open as [DistrictType, string]
  const kind = DISTRICT_TYPES[type]
  const button = 'rounded border border-sky-300 bg-white px-1.5 font-semibold text-sky-900 hover:bg-sky-100'
  return (
    <p className="flex flex-wrap items-center gap-1.5 border-b border-sky-200 bg-sky-50/60 px-3 py-1 font-sans text-xs text-sky-950 print:hidden">
      {option.codes.length === 1 ? (
        <>
          <span>Only on some ballots here. Is {kind} {code} on yours?</span>
          <button type="button" onClick={() => ask.onChange(type, code)} className={button}>
            Yes
          </button>
          <button type="button" onClick={() => ask.onChange(type, NO_RACE)} className={button}>
            No
          </button>
        </>
      ) : (
        <>
          <span>Only on some ballots here. Which {kind} is on yours?</span>
          {option.codes.map((c) => (
            <button key={c.code} type="button" onClick={() => ask.onChange(type, c.code)} className={button}>
              {c.label}
            </button>
          ))}
          <button type="button" onClick={() => ask.onChange(type, NO_RACE)} className={button}>
            None of these
          </button>
        </>
      )}
    </p>
  )
}
