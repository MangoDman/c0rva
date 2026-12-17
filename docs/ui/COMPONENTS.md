# Corva UI components

Every control is built in `ui/src/kit` (no UI library). Each behaviour below is checked by `ui/src/kit/kit.test.tsx`.

**Look.** Quiet, in the manner of a system app: the system font, a light or dark neutral surface, hairline borders, one azure accent (`#0071e3`, `#0a84ff` at night) used for the main action and nothing else. No gradients, shadows on cards, or decorative art. Structure follows a sidebar, a breadcrumb bar and an optional right-hand Computer pane (closed until asked for).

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

**Ask bar (companion window).** In the manner of Siri on the Mac: Option+Space shows a glass panel under the notch with an orb, a text field and a microphone. It stays until Esc, grows downward to show the conversation and approval questions, and fits its window to its content. While Corva works the orb turns and a soft blue light runs around the panel's edge; "needs you" lights it brighter with a chime; "done" shows a tick. Real glass comes from the system (macOS popover material), with corners of 24 and a concentric inner layout. It has its own brain session. Sounds are FaceUnlock's and can be switched off in Settings.

**Windows, macOS, Linux.** The shell is Tauri 2, which targets all three; the notch pill places itself at top centre of the primary screen on every platform. Only macOS has been built and run so far.

**Logo and orb.** The logo is the orb: a blue glass circle with a soft swirl of white and cyan, a specular highlight and a thin bright rim (`assets/corva-orb.svg`; `Orb` in `ui/src/art.tsx` draws the same picture). In the app it is the default assistant, the brand mark, and the thinking indicator; its swirl turns slowly, faster while Corva works, and it greys out when the brain is offline. The app icon is the orb on a dark tile.

**Sounds.** Original, synthesised by `scripts/make_sounds.py` (soft sine bells): open, retract, notice, done, error, start, stop, tap, hover. Run the script to regenerate `ui/public/sounds/`.
