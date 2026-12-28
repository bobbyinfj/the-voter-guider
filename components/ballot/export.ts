import {
  ABSTAIN,
  NOTES_ONLY,
  UNSURE,
  pickLabel,
  contestLabel,
  isMeasure,
  isPick,
  layoutOf,
  navLabel,
  optionList,
  type BallotSection,
  type ChoiceValue,
} from './ballot'
import { ifPickWins, outcomeOf } from '@/lib/measureOutcomes'
import { impactLines } from '@/lib/plan'
import { PICKS_HEADER } from './importPicks'
import { linkedWith } from '@/lib/linkedMeasures'

// Your ballot as plain text: the Text download, and "Copy for an AI", which puts the contests you
// have a ? on (or haven't got to) first, with a neutral request to go through them one at a time. Measures
// carry our one-line summary of what happens if each side wins (lib/measureOutcomes.ts).

type Choices = Record<string, ChoiceValue | undefined>

interface GuideInfo {
  guideTitle: string
  electionTitle: string
  date: string
  sections: BallotSection[]
  choices: Choices
}

function noteLines(choice?: ChoiceValue): string[] {
  return [
    ...(choice?.notes ? [`    Notes: ${choice.notes}`] : []),
    ...Object.entries(choice?.candidateNotes ?? {}).map(([name, note]) => `    On ${name}: ${note}`),
  ]
}

export function guideText({ guideTitle, electionTitle, date, sections, choices }: GuideInfo): string {
  const lines = [guideTitle, `${electionTitle} · ${date}`]
  lines.push('Practice copy from the Voter Guider (unofficial). Not a ballot.', '')
  for (const section of sections) {
    lines.push(section.label.toUpperCase())
    for (const ballot of section.items) {
      const choice = choices[ballot.id]
      lines.push(`  ${contestLabel(ballot)}: ${choice ? pickLabel(choice, ballot) : '(no choice)'}`)
      // What it does (if your pick wins, who it affects, the vote needed), as on My decisions
      lines.push(...impactLines(ballot, choice).map((l) => `    - ${l}`))
      lines.push(...noteLines(choice))
    }
    lines.push('')
  }
  return lines.join('\n')
}

type Group = 'help' | 'unsure' | 'untouched' | 'leaning' | 'decided' | 'blank'

function groupOf(choice?: ChoiceValue): Group {
  if (!choice || choice.selection === NOTES_ONLY) return 'untouched'
  if (choice.selection === UNSURE) return 'help'
  if (choice.selection === ABSTAIN) return 'blank'
  if (choice.status === 'unsure' || choice.status === 'possible') return 'unsure'
  return choice.status === 'tentative' ? 'leaning' : 'decided'
}

const HEADINGS: Record<Group, string> = {
  help: 'NO CLUE YET (I need the most help here)',
  unsure: "NOT SURE (I marked choices as not sure or possibly, but haven't decided)",
  untouched: "HAVEN'T LOOKED AT YET",
  leaning: 'LEANING',
  decided: 'DECIDED',
  blank: 'LEAVING BLANK ON PURPOSE',
}

export function helpRequestText({ electionTitle, date, sections, choices, link }: GuideInfo & { link: string }): string {
  const groups = new Map<Group, string[]>((Object.keys(HEADINGS) as Group[]).map((g) => [g, []]))
  for (const section of sections)
    for (const item of section.items) {
      const choice = choices[item.id]
      const group = groupOf(choice)
      const lines = groups.get(group)!
      const pick = isPick(choice?.selection) ? `: ${pickLabel(choice!, item)}` : ''
      lines.push(`- ${navLabel(item)}${pick}`)
      // Where you're stuck, the choices on the ballot so the answer can cover each one
      if (group === 'help' || group === 'unsure') {
        const options = isMeasure(item)
          ? (layoutOf(item)?.responses ?? ['Yes', 'No'])
          : (item.office?.candidates.map((c) => c.name) ?? optionList(item.options))
        if (options.length) lines.push(`    Choices: ${options.join(' / ')}${!isMeasure(item) && options.length === 1 ? ' (only one candidate)' : ''}`)
        // The official vote threshold, which AIs get wrong (Colorado amendments need 55%, statutes a majority)
        const passes = (item.metadata as { passes?: unknown } | null)?.passes
        if (typeof passes === 'string') lines.push(`    ${passes} (official voter guide)`)
        const outcome = outcomeOf(item.id)
        if (outcome) lines.push(`    If Yes wins: ${outcome.yes}`, `    If No wins: ${outcome.no}`)
        for (const { group, others } of linkedWith(item.id)) lines.push(`    Linked with ${others.map((m) => m.label).join(', ')}: ${group.note}`)
      } else if (ifPickWins(item.id, choice?.selection)) {
        lines.push(`    If it wins: ${ifPickWins(item.id, choice?.selection)}`)
      }
      lines.push(...noteLines(choice))
    }
  const out = [
    `I'm working through my ballot for the ${electionTitle} (${date}). Below is where I am, from the Voter Guider (${link}).`,
    'Please go through the "no clue yet" and "not sure" contests one at a time, in the order listed, then the ones I haven\'t looked at. For each: what the office or measure does or would change, who or what the choices are and how they differ, the strongest arguments on each side, and one or two good sources with a sentence on what each says.',
    "After each one, ask me where I'm leaning before moving on. Keep a running list of my picks, each with a sentence on what happens if it wins, so I can see them all at the end.",
    "Don't tell me how to vote, and say where the information is thin or disputed.",
    `When we're done, end with the line ${PICKS_HEADER} and then my picks, one per line, using the contest names as written below: "<contest>: <my choice> (decided or leaning) — <my reason, if I gave one>". I'll paste that list back into the Voter Guider.`,
    '',
  ]
  for (const [group, lines] of groups) if (lines.length) out.push(`${HEADINGS[group]} (${groupCount(lines)})`, ...lines, '')
  return out.join('\n').trimEnd()
}

const groupCount = (lines: string[]) => lines.filter((l) => l.startsWith('- ')).length
