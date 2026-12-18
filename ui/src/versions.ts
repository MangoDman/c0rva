// Reply versions. Trying a reply again keeps the earlier one: the retried question is stored once more, marked `retry`,
// and everything after it is the next version of the same reply. Only the chosen version is shown, with a 1/2 switcher.
import type { Item } from './brain'

export interface VersionInfo { key: number; count: number; index: number }

/** The items to show, and for the last item of each reply with more than one version, how to switch. */
export function applyVersions(items: Item[], picked: Record<number, number>): { shown: Item[]; info: Map<number, VersionInfo> } {
  const shown: Item[] = []; const info = new Map<number, VersionInfo>()
  let lead: Item | null = null; let versions: Item[][] = []
  const close = () => {
    if (lead) {
      shown.push(lead)
      const idx = Math.min(Math.max(picked[lead.id] ?? versions.length - 1, 0), versions.length - 1)
      const chosen = versions[idx]; shown.push(...chosen)
      const last = chosen.at(-1)
      if (versions.length > 1 && last) info.set(last.id, { key: lead.id, count: versions.length, index: idx })
    } else for (const v of versions) shown.push(...v)
    lead = null; versions = []
  }
  for (const i of items) {
    if (i.kind === 'you' && !i.retry) { close(); lead = i; versions = [[]] }
    else if (i.kind === 'you' && i.retry && lead) versions.push([])
    else if (lead) versions.at(-1)!.push(i)
    else { if (!versions.length) versions = [[]]; versions[0].push(i) }
  }
  close()
  return { shown, info }
}
