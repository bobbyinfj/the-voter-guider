'use client'

import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Landmark } from 'lucide-react'
import type { MeasureOutcome } from '@/lib/measureOutcomes'
import type { MeasureOfficial } from '@/components/MeasureExplainer'

// What happens if Yes wins and if No wins, in one plain sentence each: our summary of the official
// text (lib/measureOutcomes.ts), with the side you picked outlined. The official wording it was
// written from (the voter guide's "A yes vote means", fiscal impact, or the printed question) is a
// click away in a popover, not repeated beside it.
export default function MeasureOutcomes({
  outcome,
  selection,
  official,
  question,
}: {
  outcome: MeasureOutcome
  selection?: string
  official: MeasureOfficial
  question?: string | null
}) {
  const rows = [
    { value: 'YES', label: 'If Yes wins', text: outcome.yes, tone: 'text-green-800' },
    { value: 'NO', label: 'If No wins', text: outcome.no, tone: 'text-red-800' },
  ]
  return (
    <div className="space-y-1">
      {rows.map((row) => (
        <p key={row.value} className={`rounded px-1.5 py-1 ${selection === row.value ? 'bg-white ring-1 ring-sky-400' : ''}`}>
          <span className={`font-semibold ${row.tone}`}>{row.label}:</span> {row.text}
        </p>
      ))}
      <p className="flex flex-wrap items-center gap-x-1 text-xs text-sky-800">
        <span>Voter Guider summary of the</span>
        <OfficialText official={official} question={question} fallbackUrl={outcome.source} />
      </p>
    </div>
  )
}

// "Official text" button and its popover (click, not hover, so it works on phones; Escape or a
// click outside closes it). A plain government-building icon: no state seals, which the design
// rules leave out and state law restricts.
function OfficialText({ official, question, fallbackUrl }: { official: MeasureOfficial; question?: string | null; fallbackUrl: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  const source = official.sourceUrl ?? fallbackUrl
  const meaning = official.yesMeans || official.noMeans
  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-semibold ${open ? 'bg-sky-200 text-sky-900' : 'hover:bg-sky-100'}`}
      >
        <Landmark aria-hidden className="h-3.5 w-3.5" />
        official text
      </button>
      {open && (
        <span
          role="dialog"
          aria-label="Official text"
          className="fixed inset-x-4 top-24 z-30 block max-h-[70vh] overflow-y-auto rounded-md border border-gray-300 bg-white p-3 text-left text-sm text-gray-800 shadow-lg sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-1 sm:w-[24rem]"
        >
          <span className="mb-1 block text-[0.625rem] font-bold uppercase tracking-wider text-gray-500">Official text, word for word</span>
          {meaning ? (
            <>
              {official.yesMeans && (
                <span className="mb-1.5 block">
                  <span className="font-semibold text-green-800">A YES vote means: </span>
                  {official.yesMeans}
                </span>
              )}
              {official.noMeans && (
                <span className="mb-1.5 block">
                  <span className="font-semibold text-red-800">A NO vote means: </span>
                  {official.noMeans}
                </span>
              )}
            </>
          ) : (
            question && <span className="mb-1.5 block italic">“{question}”</span>
          )}
          {official.fiscalImpact && (
            <span className="mb-1.5 block text-xs">
              <span className="font-semibold">Fiscal impact: </span>
              {official.fiscalImpact}
            </span>
          )}
          {(official.placedBy || official.passes) && (
            <span className="mb-1.5 block text-xs text-gray-600">{[official.placedBy, official.passes].filter(Boolean).join(' · ')}</span>
          )}
          <a href={source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-xs text-blue-700 underline">
            {meaning ? 'Official voter guide' : 'Official source'} <ExternalLink aria-hidden className="h-3 w-3" />
          </a>
        </span>
      )}
    </span>
  )
}
