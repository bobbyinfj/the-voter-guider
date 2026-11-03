import data from '../data/measures/outcomes.json'

// What happens if Yes wins and if No wins, one plain sentence each (data/measures/outcomes.json,
// built by data/research/measure-builders/outcomes.py). Our summary of the official text, shown as
// a Voter Guider summary with the source it was written from.
export interface MeasureOutcome {
  yes: string
  no: string
  source: string
}

const OUTCOMES: Record<string, MeasureOutcome> = data

export const outcomeOf = (measureId: string): MeasureOutcome | undefined => OUTCOMES[measureId]

// The sentence for a stored Yes/No pick, or nothing for any other selection
export function ifPickWins(measureId: string, selection?: string): string | undefined {
  const outcome = OUTCOMES[measureId]
  if (!outcome) return undefined
  return selection === 'YES' ? outcome.yes : selection === 'NO' ? outcome.no : undefined
}
