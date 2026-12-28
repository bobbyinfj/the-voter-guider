'use client'

import { ABSTAIN, isPick, isSettled, contestLabel, pickLabel, type BallotSection, type ChoiceValue } from './ballot'
import { WhyNote } from './Contest'
import { impactLines } from '@/lib/plan'

interface ReviewSheetProps {
  sections: BallotSection[]
  choices: Record<string, ChoiceValue>
  readOnly: boolean
  onEdit: (itemId: string) => void
  // Save a note on a contest you've picked ("why this pick")
  onNote?: (itemId: string, notes: string) => void
}

// "My decisions": every pick at a glance, like the review screen on a ballot marking device. In the
// ballot's sections, or its priority groups when the voter turned those on. Under each contest, a
// few lines on what it does (lib/plan.ts impactLines) and your notes as the why.
export default function ReviewSheet({ sections, choices, readOnly, onEdit, onNote }: ReviewSheetProps) {
  return (
    <div className="space-y-6">
      {sections.map((section) => (
        <section key={section.key} className="border-2 border-gray-900 bg-white">
          <h3 className="bg-gray-900 px-4 py-1.5 text-sm font-bold uppercase tracking-wider text-white">
            {section.label}
          </h3>
          {section.subsection && <p className="border-b border-gray-300 px-4 py-1 text-xs text-gray-600">{section.subsection}</p>}
          <ul>
            {section.items.map((item) => {
              const choice = choices[item.id]
              const lines = impactLines(item, choice)
              return (
                <li key={item.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-gray-300 px-4 py-2 first:border-t-0">
                  <div className="min-w-0 flex-1 basis-56 text-sm text-gray-700">
                    {contestLabel(item)}
                    {lines.length > 0 && (
                      <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-xs text-gray-600">
                        {lines.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div
                    className={`flex-1 basis-40 font-semibold ${
                      !isSettled(choice) ? 'text-amber-700' : choice!.selection === ABSTAIN ? 'text-gray-500' : 'text-gray-900'
                    }`}
                  >
                    {choice ? pickLabel(choice, item) : 'No choice yet'}
                    {choice?.notes && (
                      <span className="block text-xs font-normal text-gray-600 whitespace-pre-line">
                        <span className="font-semibold">Why / notes:</span> {choice.notes}
                      </span>
                    )}
                    {Object.entries(choice?.candidateNotes ?? {}).map(([name, note]) => (
                      <span key={name} className="block text-xs font-normal text-gray-600 whitespace-pre-line">
                        On {name}: {note}
                      </span>
                    ))}
                    {!readOnly && onNote && choice && isPick(choice.selection) && <WhyNote itemId={item.id} notes={choice.notes} onNote={onNote} />}
                  </div>
                  <button
                    type="button"
                    onClick={() => onEdit(item.id)}
                    className="text-xs text-blue-600 hover:underline print:hidden"
                  >
                    {readOnly ? 'View on ballot' : isSettled(choice) ? 'Change' : 'Decide'}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
