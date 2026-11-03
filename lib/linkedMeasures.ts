import data from '../data/measures/linked.json'

// Measures on one ballot whose outcomes depend on each other (data/measures/linked.json): "decide
// these together", with our plain summary of what the official analysis says and its source
export interface LinkedGroup {
  // ifNo: shown on the other measures when the voter has picked No on this one
  measures: { id: string; label: string; ifNo?: string }[]
  note: string
  source: { url: string; name: string; retrieved: string }
}

const GROUPS: LinkedGroup[] = data.groups

export const linkedGroups = (): LinkedGroup[] => GROUPS

// The groups a measure is in, each with the other measures in it
export function linkedWith(measureId: string): { group: LinkedGroup; others: LinkedGroup['measures'] }[] {
  return GROUPS.filter((g) => g.measures.some((m) => m.id === measureId)).map((group) => ({
    group,
    others: group.measures.filter((m) => m.id !== measureId),
  }))
}
