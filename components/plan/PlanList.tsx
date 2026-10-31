'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2, Circle, CircleHelp } from 'lucide-react'

export interface PlanListRow {
  id: string
  label: string
  href: string
  reasons: string[]
  stakes: { grade: string; money: string | null } | null
  affects: { who: 'everyone' | 'some'; text: string; source: string } | null
  pick: string | null
  settled: boolean
  somePlaces: boolean
}

export interface PlanListTier {
  title: string
  about: string
  rows: PlanListRow[]
}

const GRADE = { High: 'bg-slate-800 text-white', Medium: 'bg-slate-300 text-slate-900', Lower: 'bg-slate-100 text-slate-700' } as Record<string, string>

// The planning list. A race that's only on some ballots asks "on yours?" where it falls in the list,
// not up front; the answer is kept in this browser.
export default function PlanList({ electionId, tiers }: { electionId: string; tiers: PlanListTier[] }) {
  const key = `plan-districts:${electionId}`
  const [answers, setAnswers] = useState<Record<string, 'yes' | 'no'>>({})
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only answers, read after hydration
      setAnswers(JSON.parse(localStorage.getItem(key) ?? '{}'))
    } catch {}
  }, [key])
  const save = (next: Record<string, 'yes' | 'no'>) => {
    setAnswers(next)
    localStorage.setItem(key, JSON.stringify(next))
  }
  const answer = (id: string, value: 'yes' | 'no') => save({ ...answers, [id]: value })
  const showHidden = (ids: string[]) => save(Object.fromEntries(Object.entries(answers).filter(([id]) => !ids.includes(id))))

  return (
    <div className="space-y-6">
      {tiers.map((tier, t) => {
        const rows = tier.rows.filter((r) => answers[r.id] !== 'no')
        const hidden = tier.rows.length - rows.length
        return (
          <section key={tier.title} className="border-[1.5px] border-ballot-ink bg-white font-sans">
            <header className="bg-ballot-head px-4 py-2">
              <h2 className="font-bold">
                {t + 1}. {tier.title} <span className="font-normal text-gray-600">({rows.length})</span>
              </h2>
              <p className="text-sm text-gray-700">{tier.about}</p>
            </header>
            <ol>
              {rows.map((row) => (
                <li key={row.id} className="border-t border-gray-200 px-4 py-2">
                  <div className="flex items-start gap-2">
                    {row.settled ? (
                      <CheckCircle2 aria-label="Decided" className="mt-0.5 h-4 w-4 shrink-0 text-green-700" />
                    ) : row.pick ? (
                      <CircleHelp aria-label="Not settled" className="mt-0.5 h-4 w-4 shrink-0 text-purple-600" />
                    ) : (
                      <Circle aria-label="Not decided" className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline gap-x-2">
                        <a href={row.href} className="font-semibold text-blue-800 hover:underline">
                          {row.label}
                        </a>
                        {row.stakes && (
                          <span
                            title={row.stakes.money ? `Official estimate: ${row.stakes.money}` : 'No dollar figure in the official summary'}
                            className={`rounded-full px-1.5 text-xs font-semibold ${GRADE[row.stakes.grade]}`}
                          >
                            {row.stakes.grade} stakes
                          </span>
                        )}
                        <span className={`text-sm ${row.settled ? 'text-gray-900' : 'text-gray-500'}`}>{row.pick ?? 'Not decided yet'}</span>
                      </p>
                      {row.affects && (
                        <p className="text-sm text-gray-700">
                          <span className="font-semibold">{row.affects.who === 'everyone' ? 'Affects everyone:' : 'Affects some people:'}</span>{' '}
                          {row.affects.text}{' '}
                          <a href={row.affects.source} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-800 underline">
                            source
                          </a>
                        </p>
                      )}
                      {row.reasons.length > 0 && <p className="text-xs text-gray-500">{row.reasons.join(' · ')}</p>}
                      {row.somePlaces && !answers[row.id] && (
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-700">
                          Only on some ballots here. On yours?
                          <button type="button" onClick={() => answer(row.id, 'yes')} className="rounded border border-gray-300 px-1.5 hover:bg-gray-100">
                            Yes
                          </button>
                          <button type="button" onClick={() => answer(row.id, 'no')} className="rounded border border-gray-300 px-1.5 hover:bg-gray-100">
                            No, hide it
                          </button>
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            {hidden > 0 && (
              <p className="border-t border-gray-200 px-4 py-1.5 text-xs text-gray-500">
                {hidden} not on your ballot, hidden.{' '}
                <button
                  type="button"
                  onClick={() => showHidden(tier.rows.map((r) => r.id))}
                  className="text-blue-700 underline"
                >
                  Show
                </button>
              </p>
            )}
          </section>
        )
      })}
    </div>
  )
}
