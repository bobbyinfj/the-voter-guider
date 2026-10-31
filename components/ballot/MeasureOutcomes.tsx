import type { MeasureOutcome } from '@/lib/measureOutcomes'

// What happens if Yes wins and if No wins, in one plain sentence each: our summary of the official
// text (lib/measureOutcomes.ts), with the side you picked outlined
export default function MeasureOutcomes({ outcome, selection }: { outcome: MeasureOutcome; selection?: string }) {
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
      <p className="text-xs text-sky-800">
        Voter Guider summary of the{' '}
        <a href={outcome.source} target="_blank" rel="noopener noreferrer" className="underline">
          official text
        </a>
      </p>
    </div>
  )
}
