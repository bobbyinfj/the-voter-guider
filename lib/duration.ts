import data from '../data/measures/duration.json'

// How long a measure that raises or keeps money lasts ("No end date", "Up to 10 years", "One-time"),
// from its ballot text (data/measures/duration.json). A tax with no end date was something a voter
// weighed on every revenue measure; the ballot rarely says so in as many words.
export interface MeasureDuration {
  label: string
  // The ballot's own words; none means the ballot text sets no end date
  quote?: string
}

const DURATIONS: Record<string, MeasureDuration> = data.measures

export const durationOf = (measureId: string): MeasureDuration | undefined => DURATIONS[measureId]

// For hover text: where the label comes from
export const durationNote = (d: MeasureDuration) => (d.quote ? `Ballot text: “${d.quote}”` : 'The ballot text sets no end date')
