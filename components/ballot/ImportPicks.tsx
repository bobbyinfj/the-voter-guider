'use client'

import { useState } from 'react'
import { navLabel, pickLabel, STATUS_WORDS, type BallotItem, type ChoiceStatus, type ChoiceValue, type SoftStatus } from './ballot'
import { readPicks, PICKS_HEADER, type ReadResult } from './importPicks'

// "Paste picks from an AI": the list an AI chat writes at the end of a Copy for an AI session, read
// back onto the ballot. Every match is shown first, with what it would replace; only the ones the
// voter leaves ticked are saved. A "why" from the list becomes the contest's note when it has none.
export default function ImportPicks({
  items,
  choices,
  onSave,
  onDone,
}: {
  items: BallotItem[]
  choices: Record<string, ChoiceValue>
  onSave: (ballotId: string, selection: string, notes?: string, status?: ChoiceStatus, marks?: Record<string, SoftStatus> | null) => void
  onDone: () => void
}) {
  const [text, setText] = useState('')
  const [result, setResult] = useState<ReadResult | null>(null)
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [saved, setSaved] = useState<number | null>(null)

  const same = (id: string, selection: string, status: ChoiceStatus) =>
    choices[id]?.selection === selection && (choices[id]?.status ?? 'decided') === status && !choices[id]?.marks
  const read = () => {
    const r = readPicks(text, items)
    setResult(r)
    setSaved(null)
    // Nothing to change where the ballot already says the same
    setSkipped(new Set(r.picks.filter((p) => same(p.item.id, p.selection, p.status)).map((p) => p.item.id)))
  }
  const toSave = result?.picks.filter((p) => !skipped.has(p.item.id)) ?? []
  const save = () => {
    for (const p of toSave) onSave(p.item.id, p.selection, choices[p.item.id]?.notes || p.why, p.status, null)
    setSaved(toSave.length)
  }

  return (
    <section className="space-y-3 border-2 border-gray-900 bg-white p-4 font-sans text-sm">
      <h3 className="text-base font-bold">Paste picks from an AI</h3>
      <p className="text-gray-700">
        Worked through your ballot in a chat after &ldquo;Copy for an AI&rdquo;? Ask it for the list under &ldquo;{PICKS_HEADER}&rdquo; it
        was asked to write at the end, and paste it here. You&apos;ll see each pick before anything is saved.
      </p>
      <textarea
        aria-label="Picks from an AI chat"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        placeholder={`${PICKS_HEADER}\nAmendment 87: No (decided) — why\nProposition 136: Yes (leaning)`}
        className="w-full rounded border border-gray-300 px-2 py-1.5 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-sky-400"
      />
      <button type="button" onClick={read} disabled={!text.trim()} className="rounded bg-gray-900 px-3 py-1.5 font-semibold text-white disabled:opacity-40">
        Read the picks
      </button>

      {result && (
        <div className="space-y-2">
          {result.picks.length === 0 ? (
            <p className="text-amber-800">No picks matched a contest on this ballot.</p>
          ) : (
            <ul className="divide-y divide-gray-200 border-y border-gray-200">
              {result.picks.map((p) => {
                const current = choices[p.item.id]
                const unchanged = same(p.item.id, p.selection, p.status)
                return (
                  <li key={p.item.id} className="flex items-start gap-2 py-1.5">
                    <input
                      type="checkbox"
                      aria-label={`Save ${navLabel(p.item)}`}
                      checked={!skipped.has(p.item.id)}
                      disabled={unchanged}
                      onChange={(e) => {
                        const next = new Set(skipped)
                        if (e.target.checked) next.delete(p.item.id)
                        else next.add(p.item.id)
                        setSkipped(next)
                      }}
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p>
                        <span className="font-semibold">{navLabel(p.item)}:</span> {pickLabel({ selection: p.selection, status: p.status }, p.item)}
                        {p.status === 'decided' && ` (${STATUS_WORDS.decided})`}
                        <span className="text-gray-500">
                          {' '}
                          · {unchanged ? 'already on your ballot' : current ? `now: ${pickLabel(current, p.item)}` : 'nothing picked yet'}
                        </span>
                      </p>
                      {p.why && (
                        <p className="text-xs text-gray-600">
                          Why: {p.why}
                          {current?.notes ? ' (your own note stays)' : ' (saved as your note)'}
                        </p>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {result.unmatched.length > 0 && (
            <div className="text-xs text-gray-600">
              <p className="font-semibold">Couldn&apos;t match these to a contest or choice on your ballot, so they&apos;re left out:</p>
              <ul className="ml-4 list-disc">
                {result.unmatched.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          )}
          {saved === null ? (
            toSave.length > 0 && (
              <button type="button" onClick={save} className="rounded bg-blue-700 px-3 py-1.5 font-semibold text-white">
                Save {toSave.length} {toSave.length === 1 ? 'pick' : 'picks'} to my ballot
              </button>
            )
          ) : (
            <p role="status" className="text-green-800">
              Saved {saved} {saved === 1 ? 'pick' : 'picks'}.{' '}
              <button type="button" onClick={onDone} className="font-semibold underline">
                See My decisions
              </button>
            </p>
          )}
        </div>
      )}
    </section>
  )
}
