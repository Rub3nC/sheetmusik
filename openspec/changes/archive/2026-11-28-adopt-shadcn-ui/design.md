# Design

## Context

The motivation is in `proposal.md`, and the new requirements are in `specs/app-shell/spec.md`. Today's state:

- **Styling.** All chrome is styled by one hand-written `src/index.css` (about 520 lines) with a few colour tokens (`--bg`, `--panel`, `--accent: #4fc3a1`, `--rh`, `--lh`, `--highlight`, `--paper`). The same file also styles the score (`.score-content`, `.cursor`, `.loop-marker`, `.start-marker`, `.note-name`, `g.note.active`, `.count-in`) and the keyboard (`.key*`). Those rules must keep working.
- **Control bar.** `ControlBar.tsx` renders one flex row: back, return, play, a tempo group, a loop group (loop-mode button, On/Off toggle, clear), the names toggle, the metronome button with a hand-made panel and backdrop, a zoom group, full screen, and the title. It overflowed at 774 px with a loop set. The phone pass fixed that by tightening spacing to exactly 774 px, leaving no spare room.
- **Floating controls.** The Follow button floats over the score (`.score-wrap > .follow`). The count-in overlay lives in the same wrapper.
- **Library.** `LibraryScreen.tsx` confirms a delete inline with a Cancel/Delete pair. `UpdatePrompt.tsx` is a fixed bar.
- **Full screen.** It is requested on `document.documentElement`, so portalled popovers, menus and dialogs rendered into `body` stay visible in full screen.
- **Tests.** The browser tests find most controls by accessible name. A few use visible text: `🔁 2–3`, `On`/`Off`, `Follow ▸` and `Delete`.

## Goals / Non-Goals

**Goals:**
- One consistent component and icon language for all chrome, in shadcn/ui's dark style with the teal accent.
- A control bar that never scrolls, decided by measurement rather than fixed breakpoints.
- No change to the score, keyboard, audio or settings behaviour. The existing browser checks keep passing once their selectors are updated.

**Non-Goals:**
- A light theme, a theme switcher or user-selectable accents.
- Restyling the Verovio score or the keyboard.
- Web fonts. The app keeps the system font stack, so nothing new needs downloading for offline use.

## Decisions

### S1. shadcn/ui on Tailwind CSS v4, set up with the shadcn CLI

Add `tailwindcss` and `@tailwindcss/vite` to the Vite plugins, add an `@/*` → `src/*` alias (in both `tsconfig.app.json` and `vite.config.ts`), and run `npx shadcn@latest init`. The CLI writes `components.json`, the `cn()` helper and the theme CSS. Components are then added with `npx shadcn@latest add`:
- `button`, `button-group`, `toggle`, `popover`, `switch`, `dropdown-menu`, `alert-dialog`, `sonner`.

The component sources live in `src/components/ui/` and are ours to edit.

If the CLI can't handle the project's TypeScript 7 config, the same files are created by hand from the shadcn docs. That would be a setup detail only, with no change to the plan.

Alternative: plain Radix with our own CSS. That loses shadcn's ready-made, consistent variants, which are the reason for the change.

### S2. Theme: shadcn dark tokens, teal primary, musical tokens kept

Use shadcn's dark token set permanently: the `.dark` class on `<html>`, and `color-scheme: dark`. Neutrals come from shadcn's zinc palette. Overrides:
- `--primary`: teal `#4fc3a1`, with `--primary-foreground` `#062018`.
- `--ring`: teal.
- Pressed toggles: a teal tint, `color-mix(in oklab, var(--primary) 18%, transparent)`, with light-teal text. This matches the preview.
- Destructive: the existing red `#e5606b`.

The musical tokens stay as plain CSS variables, used only by the score and keyboard styles: `--rh`, `--lh`, `--highlight`, `--paper`, `--ink`, and `--loop`/`--loop-edge` (teal).

Alternative: shadcn's preset "green" or "teal" theme. Those don't match the chosen #4fc3a1 exactly, and the preview was approved with #4fc3a1.

### S3. Keep Tailwind's base reset away from the score and keyboard

Tailwind's base reset ("preflight") makes every `svg` `display: block` and resets margins, borders and button styles. Verovio's output nests an SVG inside an SVG, and the keyboard is an SVG. Our rules for `.cursor`, `.loop-marker` and `.start-marker` set borders explicitly.

The plan:
- Import Tailwind's layers.
- Keep the score and keyboard rules in an unlayered stylesheet, so they win over preflight's layered rules.
- Add explicit `display` and `border` declarations wherever a rule relied on browser defaults.

The existing browser checks measure the zoom, cursor containment, staff band and keyboard, and they act as the guard. They must pass unchanged.

### S4. The overflow layout: a pure plan from measured widths

There are two parts.

**`planToolbar(input) → { hidden: Set<Group>, showMore: boolean }`**, a pure, unit-tested function in `src/ui/toolbarPlan.ts`. Inputs:
- the available width;
- the gap;
- the natural width of each item, keyed and grouped;
- the More button's width.

It hides groups in priority order until everything fits:
1. `title`;
2. `zoom`;
3. `fullscreen`;
4. `practice` (names + metronome);
5. `edit` (return-to-start + clear loop);
6. `compact`: the loop on/off switch moves into the menu, and the loop button shrinks to its icon. An item can declare a `compact` width that applies once this stage is active.

The last stage was added during implementation. On the 369 px portrait screen, the always-kept controls plus More need about 432 px at 44 px targets. The user chose to compact the loop control over compacting the tempo readout. The loop range stays visible on the score.

Fixed items (back, play/pause, tempo, loop) are never hidden. The More button counts only once something is hidden. The title is flexible: it counts as fitting when at least 80 px are left for it, otherwise it hides.

**`useToolbarLayout()`**, a hook that measures with a hidden copy of the full bar:
- The copy has every item rendered at its natural size: `aria-hidden`, `visibility: hidden`, absolutely positioned.
- It's measured in `useLayoutEffect`, so there's no visible flicker, and again on `ResizeObserver` and whenever a label changes (tempo %, loop range, play/pause).
- The visible bar then renders only the items that aren't hidden, with `overflow: hidden` as a last-resort guard. That guard can never cause scrolling.

Alternatives:
- CSS-only container queries with fixed breakpoints. Labels change width (loop "12–14", tempo "100%"), so fixed breakpoints either waste room or overflow. That's the bug we hit.
- Shrinking controls below 44 px. That breaks the existing target-size requirement.

### S5. The More menu mirrors hidden controls

The More button (`MoreHorizontal` icon, accessible name "More controls") opens a shadcn `DropdownMenu` listing exactly the hidden groups, in bar order:
- **Zoom:** three items (Zoom out, Fit staves, Zoom in). They keep the menu open (`onSelect` prevents close), so repeated zooming is easy.
- **Full screen:** one item, with its label following the state.
- **Practice:**
  - a "Note names" checkbox item;
  - "Metronome", "Count-in" and "Accent" checkbox items, the same settings as the popover;
  - a separator.
- **Edit:** Return to start, and Clear loop (only when a loop exists).
- **Compact:** a "Loop on" checkbox item, only when a loop exists.

All items call the same handlers as the bar buttons, so the behaviour is identical (spec: "Settings stay usable from the menu").

### S6. Control mapping and icons

All icons are `lucide-react` (tree-shaken), at 20 px, and every icon-only button keeps its current `aria-label`, so the tests and screen readers are unaffected.

| Control | Component | Icon / content |
|---|---|---|
| Back | `Button` ghost, icon | `ChevronLeft` |
| Return to start | `Button` ghost | `SkipBack` |
| Play / Pause | `Button` default (teal) | `Play` / `Pause` |
| Tempo − value + | `ButtonGroup` | `Minus` · "90% ♩ = 90" · `Plus` |
| Loop choose | `Button` (pulses while selecting) | `Repeat` + "2–3" / "Loop" |
| Loop on/off | `Switch` (accessible name "Loop on") | — |
| Clear loop | `Button` ghost | `X` |
| Note names | `Toggle` | text "G" |
| Metronome | `Popover` trigger `Toggle` → 3 × `Switch` | `Metronome` |
| Zoom | `ButtonGroup` | `ZoomOut` · `Scan` · `ZoomIn` |
| Full screen | `Button` ghost | `Maximize` / `Minimize` |
| More | `DropdownMenu` | `MoreHorizontal` |
| Follow (floating) | `Button` default | `LocateFixed` + "Follow" |
| Import | `Button` default | `FileMusic` + "Import MusicXML" |
| Delete score | `Button` ghost + `AlertDialog` | `Trash2` |
| New version | `sonner` toast with Reload / Later actions | — |

Loop keeps today's three behaviours (choose bars, on/off keeping the range, clear) as three separate controls. Merging them into one button would make re-choosing a range or toggling it take extra taps mid-practice.

The "Tap the first bar" / "Tap the last bar" prompt moves to a hint chip over the score's top edge, so the bar's width doesn't depend on selection state (spec: "Selecting a loop").

A `size: "touch"` button variant (`h-11 min-w-11`, 44 px) is the default in the control bar and library, which keeps the 44 px requirement.

### S7. Tests and selectors

- **Updated selectors:**
  - Loop label: `getByText('🔁 2–3')` becomes the loop button's name ("Choose loop bars", text "2–3").
  - On/Off: becomes the "Loop on" switch.
  - Follow: becomes the "Follow" button.
  - The AlertDialog's "Delete" action keeps that name.
- **New smoke checks:**
  - 774 × 253 with a loop set: no overflow, no More button, all named controls present.
  - 369 × 696 portrait: no overflow, More present, and its menu offers Zoom in, Full screen, Note names and the metronome switches. Toggling Note names from the menu shows the labels.
  - A long-label case: set the loop to bars 1–4 at a width just above the fit threshold, and assert no overflow.
  - No emoji in any button: a regex over the button text.
- **Unit tests:** `planToolbar` gets tests for the priority order, the More width, the title minimum and the always-kept items.
- **Phone:** a final pass at 774 px and in full screen.

## Risks / Trade-offs

- **Tailwind's base reset changes score or keyboard rendering in subtle ways** → S3's unlayered rules. The existing geometry checks (zoom fit, cursor containment, staves in view, resize) run unchanged and must pass. The phone screenshots are compared by eye.
- **Measuring with a hidden copy costs a layout pass on every label change.** Tempo and loop labels change rarely, and play/pause swaps icons only, which keeps the same width. → Measure only on those triggers and on `ResizeObserver`, never per animation frame.
- **Menus and popovers in full screen** → full screen is on `document.documentElement`, so portals into `body` are inside it. The smoke test opens the metronome popover in full screen once.
- **Toast and dialog animations need `tw-animate-css`** → it ships with the shadcn init. Animations are CSS only and respect `prefers-reduced-motion`.
- **Bundle growth** (Radix, Tailwind output, lucide icons): an estimated 40–60 KB gzipped, against an 8 MB precache. Accepted.
- **The shadcn CLI and the TypeScript 7 config** → S1's manual fallback.

- **The measuring copy widening the page** (found on the phone): mobile Chrome grew the layout viewport to fit the hidden, wider-than-screen copy and zoomed the whole app out, which broke portrait. → The copy sits inside a zero-height `overflow: hidden` box. The smoke test now asserts the page is never wider than the viewport, at 774 px, in portrait and in the practice view. It failed before the fix.

## Migration Plan

This is a UI-only change. Settings, the library format and the service-worker cache keys are untouched. The deploy goes out through the existing Pages workflow; installed apps show the update toast and reload into the new UI. To roll back, revert the commit and redeploy.
