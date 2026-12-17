import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { Markdown } from './md'
afterEach(cleanup)
const html = (t: string) => render(<Markdown text={t} />).container
describe('Markdown', () => {
  it('makes bold, italic and inline code', () => { const c = html('a **b** *c* `d`'); expect(c.querySelector('strong')?.textContent).toBe('b'); expect(c.querySelector('em')?.textContent).toBe('c'); expect(c.querySelector('code')?.textContent).toBe('d') })
  it('makes lists, ordered and not', () => { const c = html('- one\n- two\n\n1. a\n2. b'); expect(c.querySelectorAll('ul li').length).toBe(2); expect(c.querySelectorAll('ol li').length).toBe(2) })
  it('makes fenced code blocks with their language and keeps the markup inside literal', () => { const c = html('```bash\necho **hi**\n```'); expect(c.querySelector('figure')).toBeTruthy(); expect(c.textContent).toContain('bash'); expect(c.querySelector('pre')?.textContent).toBe('echo **hi**'); expect(c.querySelector('pre strong')).toBeNull() })
  it('only links http and https, and never runs script', () => { const c = html('[ok](https://a.com) [bad](javascript:alert(1)) <img src=x onerror=alert(1)>'); const a = c.querySelectorAll('a'); expect(a.length).toBe(1); expect(a[0].getAttribute('rel')).toContain('noopener'); expect(c.querySelector('img')).toBeNull() })
  it('keeps a plain sentence as one paragraph', () => { const c = html('Just text.'); expect(c.querySelectorAll('p').length).toBe(1) })
  it('handles an unclosed code fence without losing text', () => { const c = html('```\nstill code'); expect(c.textContent).toContain('still code') })
})
