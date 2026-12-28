// "Ask Claude about this contest": opens claude.ai with a neutral prompt carrying the contest's
// ballot text and choices, for the follow-up questions a page can't answer ahead of time ("how has
// the county spent past tax money?"). The answer is Claude's, not ours, and the link says so.
// Same idea as the quiz's askClaudeUrl (lib/quiz/ask.ts).
const MAX_TEXT = 1200

export function askAboutContestUrl({
  election,
  contest,
  text,
  choices,
  measure,
}: {
  election?: string
  contest: string
  // The question as printed (measures); nothing extra for a race
  text?: string | null
  choices: string[]
  measure: boolean
}): string {
  const printed = text && text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text
  const prompt = [
    `I'm deciding how to vote on "${contest}"${election ? ` on my ballot for the ${election}` : ''}.`,
    printed ? `The ballot says: "${printed}"` : '',
    choices.length ? `The choices are: ${choices.join(' / ')}.` : '',
    measure
      ? 'Please explain it neutrally: what it would change, the strongest arguments on each side, who supports and opposes it and why, and how close the vote is likely to be. If it changes a process (how voting, ballot wording, district maps or a government office works), show a concrete before-and-after example.'
      : 'Please explain it neutrally: what this office does, how the candidates differ on what it handles, their backgrounds and records, who backs each of them, and how close the race is likely to be.',
    'Suggest one or two good sources I can check, with a sentence on what each says. Then ask me where I\'m leaning, and don\'t tell me how to vote.',
  ]
    .filter(Boolean)
    .join(' ')
  return `https://claude.ai/new?q=${encodeURIComponent(prompt)}`
}

// "Ask Claude" beside a candidate's own words: what a phrase means and what it would look like in
// the job ("What did he mean by 'national influence on election data'?"), with the quote and its
// source carried in the prompt. Claude's answer, not ours.
export function askAboutQuoteUrl({ who, contest, quote, source }: { who: string; contest?: string; quote: string; source?: string | null }): string {
  const printed = quote.length > MAX_TEXT ? `${quote.slice(0, MAX_TEXT)}…` : quote
  const prompt = [
    `${who}${contest ? `, a candidate for ${contest},` : ''} said: "${printed}"${source ? ` (source: ${source})` : ''}.`,
    'What does this mean in plain terms, what would it look like in practice in this job, and what context or counterpoints should I know?',
    "Point me to sources I can check, and don't tell me how to vote.",
  ].join(' ')
  return `https://claude.ai/new?q=${encodeURIComponent(prompt)}`
}
