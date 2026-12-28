// Shared types and helpers for the ballot-replica guide view
import type { JudgeBiography, ProfileSnippet } from '@/lib/profile'

export interface BallotCandidate {
  id: string
  name: string
  party: string | null
  incumbent: boolean
  shortBio?: string | null
  website?: string | null
  profile?: ProfileSnippet | null
  // Sourced positions (CandidateStance), each with the quote it rests on
  stances?: CandidatePosition[]
}

export interface CandidatePosition {
  position: number
  summary: string
  issue: { slug: string; name: string }
  sources: { url: string; title: string | null; quote: string | null }[]
}

export interface BallotItem {
  id: string
  number?: string | null
  title: string
  description?: string | null
  type: string
  options?: unknown
  metadata?: unknown
  office?: { id: string; district?: string | null; candidates: BallotCandidate[] } | null
}

// How you feel about an option: not sure (? in the oval), possibly, leaning toward it, or decided.
// Only decided is exclusive; the other three (soft) can be on several options of a contest at once.
export type SoftStatus = 'unsure' | 'possible' | 'tentative'
export type ChoiceStatus = SoftStatus | 'decided'
export const SOFT_STATUSES: readonly SoftStatus[] = ['tentative', 'possible', 'unsure']
export const isSoft = (s: unknown): s is SoftStatus => SOFT_STATUSES.includes(s as SoftStatus)
export const toStatus = (s?: string | null): ChoiceStatus => (isSoft(s) ? s : 'decided')
export const STATUS_WORDS: Record<ChoiceStatus, string> = {
  unsure: 'not sure',
  possible: 'possibly',
  tentative: 'leaning',
  decided: 'decided',
}

export interface ChoiceValue {
  selection: string
  notes?: string
  status?: ChoiceStatus
  // Soft labels on several options at once ({ "Jane Doe": "tentative", "Ann Lee": "possible" }); only
  // stored with two or more. `selection`/`status` are then the strongest of them (see withMark).
  marks?: Record<string, SoftStatus>
  // Your notes on each candidate, by name
  candidateNotes?: Record<string, string>
}

export interface BallotSection {
  key: string
  label: string
  subsection?: string
  notice?: string
  // Same printed heading as the section before it (only the subheading changes)
  continued?: boolean
  // The ballot prints no section bar here (LA County: the jurisdiction is in each heading)
  noBar?: boolean
  items: BallotItem[]
}

// How the county's official sample ballot prints this contest (see data/research/sample-ballots)
export interface PrintedLayout {
  source: string
  // Set when the source isn't a printed sample-ballot PDF (LA County's Interactive Sample Ballot)
  sourceName?: string
  // This contest's own file in the source, when it has one
  contestSource?: string
  style: { party: 'below' | 'right'; responses: 'stacked' | 'inline' }
  order: number
  section: string
  subsection?: string
  heading: string[]
  instructions: string[]
  notice?: string
  // designation: the ballot designation printed under the name (California)
  candidates?: { name: string; label: string; party?: string; designation?: string }[]
  writeIn?: boolean
  question?: string
  responses?: string[]
  group?: string
  table?: { caption: string | null; columns: string[]; rows: string[][] }
  note?: string
}

// Selection values the choices API accepts besides a candidate name / YES / NO
export const WRITE_IN = 'WRITE-IN:'
export const ABSTAIN = 'ABSTAIN'
// "No clue yet": you've looked at the contest and don't know. Still counts as to go.
export const UNSURE = 'UNSURE'
// No pick, but you wrote notes on the contest (kept when a pick is cleared)
export const NOTES_ONLY = 'NOTES'
// A real pick (a candidate, a write-in, YES/NO), not blank or no-clue
export const isPick = (selection?: string) =>
  !!selection && selection !== ABSTAIN && selection !== UNSURE && selection !== NOTES_ONLY
// Done with this contest: leaning toward or decided on a pick, or left blank on purpose. A ? on
// the contest or on an option is still to go.
export const isSettled = (c?: ChoiceValue) =>
  !!c && c.selection !== UNSURE && c.selection !== NOTES_ONLY && c.status !== 'unsure' && c.status !== 'possible'
// A ? on the contest ("no clue yet") or on one option
export const isUnsure = (c?: ChoiceValue) => !!c && (c.selection === UNSURE || (isPick(c.selection) && c.status === 'unsure'))

// Every soft label in a contest, by option (one pick that isn't decided counts as one label)
export function marksOf(c?: ChoiceValue): Record<string, SoftStatus> {
  if (!c || !isPick(c.selection) || !isSoft(c.status)) return {}
  return c.marks && Object.keys(c.marks).length ? c.marks : { [c.selection]: c.status }
}

// The label on one option: decided, a soft label, or nothing
export function markOf(c: ChoiceValue | undefined, option: string): ChoiceStatus | undefined {
  if (c?.selection === option && toStatus(c.status) === 'decided') return 'decided'
  return marksOf(c)[option]
}

type Pick = { selection: string; status: ChoiceStatus; marks?: Record<string, SoftStatus> }

// Set one option's label (null removes it). Decided clears every other label; a soft label added
// while another option is decided demotes that one to leaning. The strongest label leads
// (selection/status), keeping the current lead on a tie. Returns null when nothing is left.
export function withMark(c: ChoiceValue | undefined, option: string, status: ChoiceStatus | null): Pick | null {
  if (status === 'decided') return { selection: option, status }
  const decidedOn = c && isPick(c.selection) && toStatus(c.status) === 'decided' ? c.selection : null
  const marks: Record<string, SoftStatus> = decidedOn ? (decidedOn === option ? {} : { [decidedOn]: 'tentative' }) : { ...marksOf(c) }
  if (status) marks[option] = status
  else delete marks[option]
  const names = Object.keys(marks)
  if (!names.length) return null
  const strength = (n: string) => SOFT_STATUSES.length - SOFT_STATUSES.indexOf(marks[n])
  const best = Math.max(...names.map(strength))
  const top = names.filter((n) => strength(n) === best)
  const lead = top.find((n) => n === c?.selection) ?? top.find((n) => n === option) ?? top[0]
  return { selection: lead, status: marks[lead], ...(names.length > 1 ? { marks } : {}) }
}

// Clicking an oval steps its label: empty → leaning → decided → possibly → not sure → empty
const NEXT: Record<ChoiceStatus | 'none', ChoiceStatus | null> = {
  none: 'tentative',
  tentative: 'decided',
  decided: 'possible',
  possible: 'unsure',
  unsure: null,
}
export const stepMark = (c: ChoiceValue | undefined, option: string): Pick | null =>
  withMark(c, option, NEXT[markOf(c, option) ?? 'none'])

// A measure's printed responses map, in order, to these stored values
export const MEASURE_VALUES = ['YES', 'NO'] as const

const LEVEL_ORDER: Record<string, number> = { federal: 0, state: 1, county: 2, city: 3, school: 4, special: 5, district: 6 }
const LEVEL_LABELS: Record<string, string> = {
  federal: 'Federal',
  state: 'State',
  county: 'County',
  city: 'City',
  school: 'School',
  special: 'Special district',
  district: 'District',
}

function meta(item: BallotItem): Record<string, unknown> {
  return item.metadata && typeof item.metadata === 'object' ? (item.metadata as Record<string, unknown>) : {}
}

export function isMeasure(item: BallotItem): boolean {
  return item.type !== 'candidate'
}

export function levelOf(item: BallotItem): string {
  const level = meta(item).level
  return typeof level === 'string' ? level : 'state'
}

export function layoutOf(item: BallotItem): PrintedLayout | null {
  const b = meta(item).ballot
  return b && typeof b === 'object' && typeof (b as PrintedLayout).order === 'number' ? (b as PrintedLayout) : null
}

export function optionList(options: unknown): string[] {
  return Array.isArray(options) ? options.filter((o): o is string => typeof o === 'string') : []
}

// Printed ballot order when the election has a sample-ballot layout; otherwise races in
// sortOrder, then measures grouped statewide → county → city → district
export function orderForBallot<T extends BallotItem>(items: T[]): T[] {
  const sortOrder = (i: BallotItem) => (typeof meta(i).sortOrder === 'number' ? (meta(i).sortOrder as number) : 100)
  const fallback = (a: T, b: T) =>
    Number(isMeasure(a)) - Number(isMeasure(b)) ||
    (isMeasure(a)
      ? (LEVEL_ORDER[levelOf(a)] ?? 9) - (LEVEL_ORDER[levelOf(b)] ?? 9) ||
        (a.number ?? '').localeCompare(b.number ?? '', undefined, { numeric: true })
      : sortOrder(a) - sortOrder(b))
  return [...items].sort((a, b) => {
    const la = layoutOf(a)
    const lb = layoutOf(b)
    if (la && lb) return la.order - lb.order
    if (la || lb) return la ? -1 : 1
    return fallback(a, b)
  })
}

// "the county's official sample ballot", or what the layout was actually copied from
export function layoutSourceName(items: BallotItem[]): string {
  return (items[0] && layoutOf(items[0])?.sourceName) || "the county's official sample ballot"
}

export function hasPrintedLayout(items: BallotItem[]): boolean {
  return items.length > 0 && items.every((i) => layoutOf(i))
}

// Groups already-ordered items into sections: as printed (consecutive section/subsection
// headings) when there's a layout, otherwise races by level then measures by level
export function groupSections(items: BallotItem[]): BallotSection[] {
  const sections: BallotSection[] = []
  for (const item of items) {
    const printed = layoutOf(item)
    const level = levelOf(item)
    const key = printed
      ? `${printed.section}|${printed.subsection ?? ''}`
      : `${isMeasure(item) ? 'measure' : 'race'}:${level}`
    const last = sections[sections.length - 1]
    if (last && last.key.split('#')[0] === key) {
      last.items.push(item)
      continue
    }
    const name = LEVEL_LABELS[level] ?? level
    sections.push({
      key: `${key}#${sections.length}`,
      label: printed ? printed.section || 'Contests' : isMeasure(item) ? `${name} measures` : `${name} offices`,
      noBar: printed ? !printed.section : undefined,
      subsection: printed?.subsection,
      continued: !!printed && last?.label === printed.section && !!printed.subsection,
      items: [item],
    })
  }
  // A notice (e.g. the partisan-preference statement) prints once, before the first
  // contest it applies to
  const shown = new Set<string>()
  for (const section of sections) {
    const notice = section.items.map((i) => layoutOf(i)?.notice).find((n) => n && !shown.has(n))
    if (notice) {
      section.notice = notice
      shown.add(notice)
    }
  }
  return sections
}

// Consecutive items printed under one heading (judicial retention questions)
export function groupRuns(items: BallotItem[]): BallotItem[][] {
  const runs: BallotItem[][] = []
  for (const item of items) {
    const group = layoutOf(item)?.group
    const last = runs[runs.length - 1]
    if (group && last && layoutOf(last[0])?.group === group) last.push(item)
    else runs.push([item])
  }
  return runs
}

// Facts that tell you how much time a contest needs, from data the bundle already has: a measure
// that needs more than a majority (its official "passes" line) and a race with one candidate
export function quickFacts(item: BallotItem): { label: string; title: string }[] {
  const facts: { label: string; title: string }[] = []
  const passes = meta(item).passes
  const share = typeof passes === 'string' ? passes.match(/(\d+) percent/)?.[1] : undefined
  if (share) facts.push({ label: `Needs ${share}%`, title: `${passes} (official voter guide)` })
  if (!isMeasure(item) && item.office?.candidates.length === 1) facts.push({ label: 'Unopposed', title: 'Only one candidate is on the ballot' })
  return facts
}

export function contestLabel(item: BallotItem): string {
  const printed = layoutOf(item)
  if (printed?.group) return item.title
  if (printed) return printed.heading.join(' ')
  return item.number ? `${item.number} — ${item.title}` : item.title
}

// Short name for the contest navigator. LA County prints a long all-caps jurisdiction line
// first ("CITY OF MONTEREY PARK GENERAL MUNICIPAL ELECTION / City Clerk"), which would hide the
// office, so those use our plain title ("Monterey Park City Clerk", "Measure AAA: …")
export function navLabel(item: BallotItem): string {
  const printed = layoutOf(item)
  const first = printed?.heading[0] ?? ''
  if (printed && !printed.group && printed.heading.length > 1 && /^[A-Z0-9 ,.'&-]{20,}$/.test(first)) {
    return item.number ? `${item.number}: ${item.title}` : item.title
  }
  return contestLabel(item)
}

// Printed text for a stored selection: "YES/FOR", the ticket "A / B", "Write-in: X"
// A pick in words with how sure you are: "Ann Lee", "Ann Lee (leaning)", or every soft label
// when there are several: "Ann Lee (leaning), Bob Ray (possibly)"
export function pickLabel(c: ChoiceValue, item?: BallotItem): string {
  const marks = Object.entries(marksOf(c))
  if (!isPick(c.selection) || !marks.length) return choiceLabel(c.selection, item)
  return marks.map(([o, m]) => `${choiceLabel(o, item)} (${STATUS_WORDS[m]})`).join(', ')
}

export function choiceLabel(selection: string, item?: BallotItem): string {
  if (selection === ABSTAIN) return 'Left blank'
  if (selection === UNSURE) return 'No clue yet'
  if (selection === NOTES_ONLY) return 'No choice yet'
  if (selection.startsWith(WRITE_IN)) return `Write-in: ${selection.slice(WRITE_IN.length)}`
  const printed = item ? layoutOf(item) : null
  const i = MEASURE_VALUES.indexOf(selection as (typeof MEASURE_VALUES)[number])
  if (i >= 0) return printed?.responses?.[i] ?? (selection === 'YES' ? 'Yes' : 'No')
  return printed?.candidates?.find((c) => c.name === selection)?.label ?? selection
}

// Links to part of the ballot (/elections/<id>#laccd-2). Readable ids: the ballot id without the
// election prefix ("ca26-laccd-2-race" → "laccd-2", "ca26-m-prop-45" → "prop-45").
// "#contest-<ballot id>" links from before still work (resolveAnchor).
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export function contestDomId(item: BallotItem): string {
  return item.id.replace(/^[a-z]{2}\d{2}-/, '').replace(/^m-/, '').replace(/-race$/, '')
}

// One candidate's row: "#laccd-2--roy-payan"
export function candidateDomId(item: BallotItem, name: string): string {
  return `${contestDomId(item)}--${slugify(name)}`
}

// Contests printed under the same jurisdiction line, like LA County's three "LOS ANGELES COMMUNITY
// COLLEGE DISTRICT" trustee seats: one link for all of them ("#los-angeles-community-college-district")
export function contestGroups(items: BallotItem[]): Map<string, { label: string; items: BallotItem[] }> {
  const groups = new Map<string, { label: string; items: BallotItem[] }>()
  for (const run of groupRuns(items)) {
    const printed = layoutOf(run[0])
    if (!printed || printed.group || printed.heading.length < 2) continue
    const key = slugify(printed.heading[0])
    const g = groups.get(key) ?? { label: printed.heading[0], items: [] }
    g.items.push(...run)
    groups.set(key, g)
  }
  for (const [key, g] of groups) if (g.items.length < 2) groups.delete(key)
  return groups
}

// What a #hash points at: the element to scroll to and the contests to show and highlight
export function resolveAnchor(hash: string, items: BallotItem[]): { elementId: string; itemIds: string[] } | null {
  let id = hash.replace(/^#/, '')
  try {
    id = decodeURIComponent(id)
  } catch {}
  if (!id) return null
  const legacy = id.startsWith('contest-') && items.find((i) => `contest-${i.id}` === id)
  if (legacy) return { elementId: contestDomId(legacy), itemIds: [legacy.id] }
  const [contest, candidate] = id.split('--')
  const item = items.find((i) => contestDomId(i) === contest)
  if (item) {
    const name = candidate && (item.office?.candidates.find((c) => slugify(c.name) === candidate)?.name ?? layoutOf(item)?.candidates?.find((c) => slugify(c.name) === candidate)?.name)
    return { elementId: name ? candidateDomId(item, name) : contestDomId(item), itemIds: [item.id] }
  }
  const group = contestGroups(items).get(id)
  if (group) return { elementId: id, itemIds: group.items.map((i) => i.id) }
  return null
}

// First sentence of a candidate statement, skipping the header lines the county prints above it
// ("PARTY PREFERENCE: DEMOCRATIC", "CANDIDATE FOR MEMBER OF THE CITY COUNCIL,5th District",
// "Age: 49", "Occupation: …"): the statement starts at the first paragraph that reads like prose
export function openingSentence(text: string): string | null {
  const paragraphs = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const start = paragraphs.findIndex(
    (p) => !/^[^.!?]{0,40}:\s/.test(p) && (/[.!?]["”’']?$/.test(p) || p.length > 100),
  )
  if (start < 0) return null
  const body = paragraphs.slice(start).join(' ')
  // A sentence ends at . ! or ? before a capital letter or the end, but not after an initial
  // ("U.S.", "Ph.D.")
  const m = body.match(/^.+?(?<!\b[A-Z])[.!?]["”’']?(?=\s+["“]?[A-Z]|$)/)
  const sentence = (m ? m[0] : body).trim()
  return sentence.length >= 20 ? sentence : null
}

// Candidates in the order the ballot prints them (the race's printed layout, else its
// options list); anyone not found keeps their place at the end
export function inPrintedOrder<T extends { name: string }>(
  people: T[],
  race: { metadata?: unknown; options?: unknown } | null | undefined,
): T[] {
  if (!race) return people
  const printed = layoutOf({ id: '', title: '', type: 'candidate', ...race })
  const names = printed?.candidates?.map((c) => c.name) ?? optionList(race.options)
  const rank = (p: T) => (names.includes(p.name) ? names.indexOf(p.name) : names.length)
  return [...people].sort((a, b) => rank(a) - rank(b))
}

// "Los Angeles County Bar Association" → "Los Angeles County Bar Assn.", to fit under a name
const shortBar = (by: string) => by.replace(/\bAssociation\b/, 'Assn.')

// A judicial candidate's record from their bar association, for the line under their name: its rating,
// or, where its list names them as N/A, that it hasn't rated them (in the list's own words on hover),
// so a race never shows one side's rating and nothing for the other. Null when no bar list covers them.
export function judgeRecord(
  p: ProfileSnippet | null | undefined,
): { text: string; by: string; title: string; url: string; rated: boolean } | null {
  const r = p?.barRating
  if (r) {
    const when = r.date ? `, rated ${r.date}` : ''
    return { text: r.value, by: shortBar(r.by), title: `${r.by}: ${r.source.title}${when} (retrieved ${r.source.retrieved})`, url: r.source.url, rated: true }
  }
  const u = p?.barUnrated
  if (u) return { text: 'Not rated (N/A)', by: shortBar(u.by), title: `${u.by}: “${u.note}” (retrieved ${u.source.retrieved})`, url: u.source.url, rated: false }
  return null
}

// A judicial race where one bar association rated every candidate the same: its rating doesn't
// separate them, and we say so (J-2). Null when anyone is unrated or the ratings differ.
export function barRatingTie(item: BallotItem): { value: string; by: string } | null {
  const ratings = (item.office?.candidates ?? []).map((c) => c.profile?.barRating ?? null)
  if (ratings.length < 2 || ratings.some((r) => !r)) return null
  const [first] = ratings as NonNullable<(typeof ratings)[number]>[]
  return ratings.every((r) => r!.value === first.value && r!.by === first.by) ? { value: first.value, by: first.by } : null
}

// Any candidate in the race has a bar rating (or is listed as unrated): a judicial race
export const isRatedJudgeRace = (item: BallotItem) => (item.office?.candidates ?? []).some((c) => c.profile?.barRating || c.profile?.barUnrated)

// The year each candidate was admitted to the California bar, from their State Bar profile (J-3).
// All or nothing: if anyone in the race lacks it, nobody gets the line.
export function lawyerSince(item: BallotItem): Map<string, { year: string; url: string }> | null {
  const out = new Map<string, { year: string; url: string }>()
  const candidates = item.office?.candidates ?? []
  for (const c of candidates) {
    const bar = c.profile?.bar
    const year = bar?.admitted?.match(/\b(\d{4})$/)?.[1]
    if (!year || !bar?.url || bar.unmatched) return null
    out.set(c.name, { year, url: bar.url })
  }
  return candidates.length ? out : null
}

// One line under a California retention question from the court's biography of the justice: the
// nominee rating it quotes, else their title and "Since <year>" (Court of Appeal pages), else the
// biography's opening sentence (Supreme Court pages, which have neither), quoted
export function biographyLine(e: JudgeBiography): { text: string; quote: boolean } | null {
  if (e.ratingWords) return { text: `Nominee rating: “${e.ratingWords}”`, quote: false }
  if (e.role.some((r) => /^Since \d{4}$/.test(r))) return { text: e.role.join(', '), quote: false }
  const first = e.paragraphs.length ? openingSentence(e.paragraphs[0]) : null
  return first ? { text: first, quote: true } : null
}
