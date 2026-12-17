# Corva UI components

Every control is built in `ui/src/kit` (no UI library). Each behaviour below is checked by `ui/src/kit/kit.test.tsx`.

**Look.** Tidyline's frame: a calm grey background, one rounded white panel, black actions, one violet accent (`#5b4df0`, lighter in night mode). Structure follows GitLab's current navigation: sidebar with create/search/lists, breadcrumb bar, right-hand drawer for the Computer pane. Type is Geist at 14 px, buttons 32 px, 8 px radii, 1 px borders, for a desktop at 100% zoom. A slow WebGL gradient (`Shader` in `art.tsx`, inspired by the shader category on 21st.dev, written from scratch) sits behind the empty-state hero; it follows the theme, pauses when hidden and draws one still frame under reduced motion.

| Component | Behaviour |
|---|---|
| Button | `type=button` by default; variants primary, secondary, ghost, danger; `disabled` and `loading` both ignore clicks, `loading` sets `aria-busy` and shows a spinner. |
| IconButton | `label` is required and is both accessible name and tooltip. |
| Icon | Drawn here (`kit/icons.tsx`), hidden from screen readers, one path per name. |
| Segmented | Labelled group; exactly one option pressed; arrows move and wrap; only the chosen option is in the tab order. |
| Field + Input/TextArea/Select | Label is tied to the control; hint is read with it; an error is announced (`role=alert`) and sets `aria-invalid`. |
| Modal | Native `<dialog>`, opens modally; closes on Escape, cancel, outside click, close button; returns focus to what opened it. |
| Menu | Button with `aria-haspopup`/`aria-expanded`; arrows move and wrap, click runs and closes, Escape or outside click closes; focus returns to the button. |
| Toast | `toast(text)` anywhere; polite live region; fades after its time. |
| Collapsible | `aria-expanded` toggles content; can start closed. |
| Avatar, Badge, Card, Empty, Kbd, Ring | Presentational; Ring describes itself in words and draws one arc per non-zero part. |

**Agent cursor (`AgentCursor`).** Accent pointer with a name tag; glides to each planned action in the Computer pane and ripples while a task runs.

**Corva island (companion window).** A black shape flush with the top edge of the screen so it merges with the notch (or sits as a pill where there is none). After FaceUnlock: it springs wider when active (`cubic-bezier(.3,1.35,.5,1)`), a blue light (`#0091ff`) flows out below it and stays on while working, four arcs spin around the mark, join into one ring when Corva needs your OK (white), and a tick draws in when a task finishes, then it draws back. Option+Space shows or hides it; click opens the chat; Esc collapses.

**Windows, macOS, Linux.** The shell is Tauri 2, which targets all three; the notch pill places itself at top centre of the primary screen on every platform. Only macOS has been built and run so far.
