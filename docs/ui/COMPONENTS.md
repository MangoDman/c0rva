# Corva UI components

Every control is built in `ui/src/kit` (no UI library). Each behaviour below is checked by `ui/src/kit/kit.test.tsx`.

**Look.** Three colours: Tiffany (accent, `#0abab5`; filled buttons use the deeper `#067d7b` so white text passes contrast), Snow (surfaces, `#f5fcfc` to white), Glacier ink (`#0b3b44`). Night mode swaps to deep teal with the same Tiffany. Frosted glass is used on the sidebar, Computer pane, cards, menus (optional) and the notch pill. Type is Nunito. Radii 12/16/24. Buttons are 40 px tall, icon buttons 36 px.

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

**Cloudy (mascot, `cloud.tsx`).** Snow cloud with icicles and a face. Moods: happy (smile), think (flat mouth, busy), wow (open mouth, asking for approval), sleep (closed eyes, brain offline). Eyes follow the pointer, blink every few seconds, and it floats gently. Animations stop under reduced-motion.

**Agent cursor (`AgentCursor`).** Tiffany pointer with a name tag; glides to each planned action in the Computer pane and ripples while a task runs.

**Cloudy pill (companion window).** A frosted pill under the notch, top centre; Option+Space shows or hides it; click expands to a chat panel (Esc collapses). Ring colour: Tiffany working, amber asking, grey offline. Its own brain session.

**Windows, macOS, Linux.** The shell is Tauri 2, which targets all three; the notch pill places itself at top centre of the primary screen on every platform. Only macOS has been built and run so far.
