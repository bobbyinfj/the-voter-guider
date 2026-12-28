import { ABSTAIN, contestLabel, isMeasure, navLabel, type BallotItem, type ChoiceStatus } from './ballot'

// Reading back the picks an AI chat lists at the end of a "Copy for an AI" session (export.ts asks
// for this format), so the decisions live on the ballot, not only in the chat:
//
//   Amendment 87: No (decided) — keeps the flat tax
//   Proposition 136: Yes (leaning)
//   County Commissioner - District 1: Stephen Fowler (decided) — protest vote
//
// Nothing is saved from here: the voter sees every match and confirms (ImportPicks.tsx).

export const PICKS_HEADER = 'MY PICKS'

export interface ReadPick {
  line: string
  item: BallotItem
  selection: string
  status: ChoiceStatus
  why?: string
}

export interface ReadResult {
  picks: ReadPick[]
  unmatched: string[]
}

const STATUS: Record<string, ChoiceStatus> = { decided: 'decided', leaning: 'tentative', possibly: 'possible', 'not sure': 'unsure' }

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\bamdt\b|\bamend\b/g, 'amendment')
    .replace(/\bprop\b/g, 'proposition')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

// Every name a contest might go by: its outline label, printed heading, title, and number ("Prop 136")
function contestKeys(item: BallotItem): string[] {
  const keys = [navLabel(item), contestLabel(item), item.title, ...(item.number ? [item.number, `${item.number} ${item.title}`] : [])]
  return [...new Set(keys.map(norm).filter(Boolean))]
}

function findContest(name: string, items: BallotItem[]): BallotItem | null {
  const want = norm(name)
  if (!want) return null
  const exact = items.filter((i) => contestKeys(i).includes(want))
  if (exact.length === 1) return exact[0]
  const partial = items.filter((i) => contestKeys(i).some((k) => k.startsWith(want) || want.startsWith(k)))
  return partial.length === 1 ? partial[0] : null
}

function findChoice(text: string, item: BallotItem): string | null {
  const want = norm(text)
  if (/^(leave )?blank( on purpose)?$|^skip$/.test(want)) return ABSTAIN
  if (isMeasure(item)) {
    if (/^(yes|for|yes for)$/.test(want)) return 'YES'
    if (/^(no|against|no against)$/.test(want)) return 'NO'
    return null
  }
  const names = item.office?.candidates.map((c) => c.name) ?? []
  const exact = names.filter((n) => norm(n) === want || norm(n).split(' / ').includes(want))
  if (exact.length === 1) return exact[0]
  // A last name alone, or the name without a middle initial, when only one candidate fits
  const words = want.split(' ')
  const loose = names.filter((n) => {
    const parts = norm(n).split(' ')
    return words.every((w) => parts.includes(w))
  })
  return loose.length === 1 ? loose[0] : null
}

// One pick per line: "<contest>: <choice> (<how sure>) — <why>". Bullets, numbering and bold markers
// are ignored; lines that don't look like a pick are left out quietly, and lines that do but don't
// match a contest or choice on this ballot come back as unmatched.
export function readPicks(text: string, items: BallotItem[]): ReadResult {
  const picks: ReadPick[] = []
  const unmatched: string[] = []
  const after = text.includes(PICKS_HEADER) ? text.slice(text.lastIndexOf(PICKS_HEADER) + PICKS_HEADER.length) : text
  for (const raw of after.split('\n')) {
    const line = raw.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\*\*/g, '').trim()
    if (!/:\s/.test(line)) continue
    // A contest's own name can hold a colon ("Prop 1: Authorizes Bonds"), so try each split point
    let read: ReadPick | null = null
    for (let at = line.indexOf(': '); at > 0 && !read; at = line.indexOf(': ', at + 1)) {
      const rest = line.slice(at + 2).match(/^([^()—–]+?)\s*(?:\((decided|leaning|possibly|not sure)\))?\s*(?:(?:[—–]|\s-\s)\s*(.*))?$/i)
      const item = rest && findContest(line.slice(0, at), items)
      const selection = item && findChoice(rest![1], item)
      if (item && selection) {
        const why = rest![3]?.trim()
        read = { line, item, selection, status: STATUS[(rest![2] ?? 'decided').toLowerCase()], ...(why ? { why } : {}) }
      }
    }
    if (!read) unmatched.push(line)
    else if (!picks.some((p) => p.item.id === read!.item.id)) picks.push(read)
  }
  return { picks, unmatched }
}
