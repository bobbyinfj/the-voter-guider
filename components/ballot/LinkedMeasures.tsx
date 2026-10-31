import { Link2 } from 'lucide-react'
import { linkedWith } from '@/lib/linkedMeasures'
import { contestDomId, type BallotItem } from './ballot'

// "Decide with Proposition 136": measures whose outcomes depend on each other (lib/linkedMeasures.ts)
export default function LinkedMeasures({ measureId }: { measureId: string }) {
  const links = linkedWith(measureId)
  if (!links.length) return null
  return (
    <>
      {links.map(({ group, others }) => (
        <div key={group.note} className="rounded border border-amber-300 bg-amber-50 px-2 py-1.5 text-amber-950">
          <p className="flex items-center gap-1 font-semibold">
            <Link2 aria-hidden className="h-3.5 w-3.5 shrink-0" />
            <span>
              Decide with{' '}
              {others.map((m, i) => (
                <span key={m.id}>
                  {i > 0 && (i === others.length - 1 ? ' and ' : ', ')}
                  <a href={`#${contestDomId({ id: m.id } as BallotItem)}`} className="underline">
                    {m.label}
                  </a>
                </span>
              ))}
            </span>
          </p>
          <p>{group.note}</p>
          <p className="text-xs text-amber-900">
            Voter Guider summary of{' '}
            <a href={group.source.url} target="_blank" rel="noopener noreferrer" className="underline">
              {group.source.name}
            </a>
          </p>
        </div>
      ))}
    </>
  )
}
