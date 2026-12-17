// A small, safe Markdown renderer for answers: paragraphs, headings, lists, **bold**, *italic*, `code`,
// [links](https://...) and fenced code blocks. It builds React elements (never raw HTML), and only
// http(s) links become links.
import { Fragment, type ReactNode } from 'react'
import { CodeBlock } from './kit'

const INLINE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*|\[[^\]\n]+\]\([^)\s]+\))/g

export function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((p, i) => {
    if (!p) return null
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i}>{p.slice(1, -1)}</code>
    if (p.startsWith('*') && p.endsWith('*') && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p)
    if (m) return /^https?:\/\//i.test(m[2]) ? <a key={i} href={m[2]} target="_blank" rel="noreferrer noopener">{m[1]}</a> : <Fragment key={i}>{m[1]}</Fragment>
    return <Fragment key={i}>{p}</Fragment>
  })
}

export function Markdown({ text }: { text: string }) {
  const out: ReactNode[] = []; const lines = text.replace(/\r\n/g, '\n').split('\n'); let i = 0; let k = 0
  while (i < lines.length) {
    const l = lines[i]
    const fence = /^```(\w*)\s*$/.exec(l)
    if (fence) { const buf: string[] = []; i++; while (i < lines.length && !/^```\s*$/.test(lines[i])) buf.push(lines[i++]); i++; out.push(<CodeBlock key={k++} code={buf.join('\n')} lang={fence[1]} />); continue }
    if (!l.trim()) { i++; continue }
    const h = /^(#{1,3})\s+(.*)$/.exec(l)
    if (h) { out.push(<p key={k++} className={`md-h md-h${h[1].length}`}>{inline(h[2])}</p>); i++; continue }
    if (/^\s*[-*]\s+/.test(l)) { const items: string[] = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, '')); out.push(<ul key={k++}>{items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>); continue }
    if (/^\s*\d+[.)]\s+/.test(l)) { const items: string[] = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, '')); out.push(<ol key={k++}>{items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ol>); continue }
    const para: string[] = []; while (i < lines.length && lines[i].trim() && !/^```/.test(lines[i]) && !/^(#{1,3})\s/.test(lines[i]) && !/^\s*([-*]|\d+[.)])\s+/.test(lines[i])) para.push(lines[i++])
    out.push(<p key={k++}>{para.map((t, j) => <Fragment key={j}>{j > 0 && <br />}{inline(t)}</Fragment>)}</p>)
  }
  return <div className="md">{out}</div>
}
