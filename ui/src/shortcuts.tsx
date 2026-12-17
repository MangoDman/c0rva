import { Kbd, Modal } from './kit'
// Every keyboard shortcut in one place. Opens with ? when you are not typing, or from Quick actions.
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const CMD = MAC ? '⌘' : 'Ctrl'
export const GROUPS: [string, [string[][], string][]][] = [
  ['Everywhere', [[[['/'], [CMD, 'K']], 'Search chats and agents, or start something'], [[[CMD, 'N']], 'New chat'], [[[CMD, 'J']], 'Show or hide the Computer pane'], [[['⌥', 'Space']], 'Call Cloudy, the floating companion, from any app (desktop app)'], [[['?']], 'These shortcuts'], [[['Esc']], 'Close a dialog or menu']]],
  ['Chat', [[[['Enter']], 'Send'], [[['Shift', 'Enter']], 'New line'], [[[CMD, '.']], 'Stop the running task']]],
]
export function Shortcuts({ close }: { close: () => void }) {
  return <Modal title="Keyboard shortcuts" wide onClose={close}>{GROUPS.map(([g, rows]) => <section key={g} className="keys"><h3>{g}</h3>{rows.map(([keys, what]) => <div key={what}><span>{keys.map((k, i) => <span key={i}>{i > 0 && ' or '}{k.map(x => <Kbd key={x}>{x}</Kbd>)}</span>)}</span><p>{what}</p></div>)}</section>)}</Modal>
}
