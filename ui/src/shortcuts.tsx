import { useEffect, useRef } from 'react'
// Every keyboard shortcut in one place. Opens with ? when you are not typing, or from Quick actions.
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const CMD = MAC ? '⌘' : 'Ctrl'
export const GROUPS: [string, [string[][], string][]][] = [
  ['Everywhere', [[[['/'], [CMD, 'K']], 'Quick actions: go to a page or ask Corva to do something'], [[['?']], 'These shortcuts'], [[['Esc']], 'Close a panel, menu or dialog'], [[['G', 'D']], 'Go to the Dashboard']]],
  ['Assistant', [[[['Enter']], 'Send your request'], [[['Esc']], 'Refuse a pending approval']]],
  ['Lists', [[[['Tab']], 'Move from row to row'], [[['Enter'], ['Space']], 'Open the row in the side panel'], [[['Esc']], 'Close the side panel']]],
]
export function Shortcuts({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null); useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} onClose={close} className="wide"><header><h2>Keyboard shortcuts</h2><button onClick={close}>Close</button></header>
    {GROUPS.map(([g, rows]) => <section key={g} className="keys"><h3>{g}</h3>{rows.map(([keys, what]) => <div key={what}><span>{keys.map((k, i) => <span key={i}>{i > 0 && ' or '}{k.map(x => <kbd key={x}>{x}</kbd>)}</span>)}</span><p>{what}</p></div>)}</section>)}</dialog>
}
