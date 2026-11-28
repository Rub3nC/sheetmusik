# Tasks

## 1. Tailwind and shadcn setup

- [x] 1.1 Add `tailwindcss` and `@tailwindcss/vite`, add the `@/*` alias to `tsconfig.app.json` and `vite.config.ts`, and run `npx shadcn@latest init`, or create its files by hand if the CLI rejects the TypeScript 7 config (design S1). Verify `npm run build` passes and `components.json` and `src/lib/utils.ts` exist
- [x] 1.2 Add the theme (design S2): shadcn dark tokens always on (`dark` class on `<html>`), teal primary `#4fc3a1` with `#062018` text, teal ring, red destructive, and the musical tokens kept as plain variables. Verify by screenshot that the existing UI still renders with its colours
- [x] 1.3 Keep the score and keyboard rules outside Tailwind's layers, and add explicit `display`/`border` declarations where they relied on defaults (design S3). Verify `npm run e2e` passes unchanged before any component work starts (zoom fit, cursor containment, staves in view, resize, offline)
- [x] 1.4 Add the components (`button` with a 44 px `touch` size, `button-group`, `toggle`, `popover`, `switch`, `dropdown-menu`, `alert-dialog`, `sonner`) and `lucide-react`. Verify `npm run build`, `npm run lint` and `npm run format:check` pass

## 2. Overflow layout

- [x] 2.1 Implement `planToolbar` in `src/ui/toolbarPlan.ts` (design S4). Verify unit tests in `test/toolbarPlan.test.ts` cover: everything fits with no More button; groups hide in the order title → zoom → fullscreen → practice → edit; More width is counted only when something is hidden; the title hides below 80 px; back, play, tempo and loop are never hidden even when nothing fits
- [x] 2.2 Implement `useToolbarLayout` (hidden measuring copy, `useLayoutEffect`, `ResizeObserver`, re-measure on label changes). Verify through the 3.x browser checks that the visible bar never overflows

## 3. Practice screen controls

- [x] 3.1 Rebuild `ControlBar` with the design S6 mapping: Lucide icons, `ButtonGroup` for tempo and zoom, separate choose/on-off/clear loop controls, a `Toggle` for "G", and the metronome as a `Popover` with three `Switch`es (replacing the hand-made panel and backdrop). Keep every accessible name. Verify the smoke flow passes with selectors updated for the loop label, the "Loop on" switch and the metronome switches
- [x] 3.2 Add the More `DropdownMenu` showing exactly the hidden groups (design S5: zoom items keep the menu open, checkbox items for note names and the three metronome settings, return and clear-loop). Verify a smoke step at 369 × 696 portrait: no control-bar overflow, More present, and Zoom in, Full screen, Note names and the metronome items present; toggling Note names from the menu shows the labels
- [x] 3.3 Move the loop-selection prompt into a hint chip over the score. Verify the smoke test asserts the bar's width is unchanged while selecting and the hint text appears and disappears
- [x] 3.4 Restyle the floating Follow button (`LocateFixed` + "Follow"). Verify `scripts/follow-check.mjs` passes with the updated name
- [x] 3.5 Add the overflow smoke checks: 774 × 253 with a loop set (no overflow, no More, all named controls present); a near-threshold width with loop 1–4 (no overflow); the metronome popover opened once in full screen. Verify all pass

- [x] 3.6 Keep the control bar's hidden measuring copy from widening the page (it sits in a zero-height clipping box); found on the phone, where portrait was zoomed out and broken. Verify the smoke page-width checks (774 × 253, portrait, practice view) fail without the fix and pass with it

## 4. Library and app shell

- [x] 4.1 Rebuild `LibraryScreen` with `Button` (`FileMusic` import, `Trash2` delete) and an `AlertDialog` confirmation ("Delete Canon in D?" with Cancel / Delete). Verify the smoke delete step passes and the dialog closes on Cancel
- [x] 4.2 Replace `UpdatePrompt` with a persistent `sonner` toast with Reload and Later actions. Verify a unit test (jsdom) that with `needRefresh` true the toast shows both actions and Later dismisses it
- [x] 4.3 Remove the chrome rules that are no longer used from `src/index.css`, keeping the score, keyboard, cursor, marker, count-in and rotate-hint styles. Verify `npm run e2e` passes and a grep shows no unused class selectors from the removed components
- [x] 4.4 Add the no-emoji check to the smoke test: no button text in the library or practice view matches `\p{Extended_Pictographic}`, with ♩ allowed in the tempo label, and every button without text has an accessible name. Verify it passes, and fails if an emoji is put back in a button
- [x] 4.5 Update `README.md` (setup notes: Tailwind, shadcn components in `src/components/ui/`, how to add one). Verify the documented `npx shadcn@latest add` command works as written

## 5. Integration

- [x] 5.1 Run `npm run lint`, `npm run format:check`, `npm test`, `npm run e2e` and `openspec validate adopt-shadcn-ui --strict`. Verify all pass
- [x] 5.2 Check on the phone via the running dev server: the bar fits at 774 px with a loop set and no More menu; in portrait the More menu works; full screen, the metronome popover, the delete dialog and the score and keyboard look unchanged. Verify with phone screenshots compared against the accent preview, and confirm with the user — *Checked on the phone (2026-11-28, Chrome 158): at 774 × 253 every control is in the bar with no overflow; the metronome popover works and also opens in full screen; portrait at 369 px shows back, play, tempo, the icon-only loop button and More, and the More menu holds the rest including Loop on; the delete dialog's Cancel and Delete work; the score, keyboard and hand colours are unchanged. Confirmed by the user, who asked to archive and deploy.*
