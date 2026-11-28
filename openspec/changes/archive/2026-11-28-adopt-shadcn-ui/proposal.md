# Proposal

## Why

The app's controls are hand-styled buttons with emoji and symbol glyphs as icons (🔁 🔍 🗑 ⏮ ⛶ ⤡ ✕). Emoji render differently on every Android version, look blurry next to text, and give the app an unfinished feel. Testing on the phone showed a second problem: Chrome's landscape viewport is only 774 px wide. There the control bar ran out of room, cut off the full-screen button, and pushed the Follow button off-screen. That is why the bar can currently scroll sideways, which I don't want.

I compared accent colours on the real practice screen (preview: https://claude.ai/artifact/6JE4njxTdEPEbh22yUeXn3) and chose to keep the current teal on a shadcn/ui-style dark theme.

## What Changes

- Restyle the app's controls and screens (library, control bar, metronome panel, dialogs, update prompt, floating Follow button) with shadcn/ui components on Tailwind CSS v4 and Radix primitives.
- Map the theme to shadcn's dark design tokens with **teal (#4fc3a1)** as the primary/accent colour. The musical colours stay as they are: blue for the right hand and cursor, orange for the left hand, pink-red for sounding notes.
- Replace every emoji or symbol icon with Lucide SVG icons, including Lucide's metronome icon. The note-names toggle stays the letter "G". Every icon-only control keeps an accessible name.
- The control bar **never scrolls horizontally**. When it runs out of room, lower-priority controls move into a "More" (⋯) menu in a fixed order:
  1. the score title hides first;
  2. then the zoom buttons;
  3. then full screen;
  4. then note names and the metronome;
  5. in portrait, also return-to-start and clear-loop.

  Back, play/pause, tempo and the loop button always stay in the bar. At the phone's 774 × 253 landscape size everything stays visible.
- The loop-selection prompt ("Tap the first bar" / "Tap the last bar") moves out of the loop button into a hint over the score, so selecting a loop no longer widens the bar.
- Delete confirmation becomes a dialog, and the "new version" bar becomes a toast with Reload and Later actions.
- The score (Verovio SVG, cursor, markers, count-in overlay) and the keyboard keep their own drawing and styles.

Out of scope:
- A light theme.
- A different accent colour.
- A tempo slider.
- Changes to how the score or keyboard look.
- New features.

## Capabilities

### New Capabilities
<!-- None. -->

### Modified Capabilities
- `app-shell`: adds requirements that the practice control bar never scrolls horizontally (an overflow menu with a fixed priority order), and that controls use one consistent SVG icon set rather than emoji. The existing layout, 44 px target and full-screen requirements are unchanged.

## Impact

- **New dependencies:** `tailwindcss` and `@tailwindcss/vite`; the shadcn component sources under `src/components/ui/`, with their deps (`radix-ui` primitives, `class-variance-authority`, `clsx`, `tailwind-merge`); `lucide-react`; `sonner`.
- **Config:** a `components.json`, plus an `@/` import alias in `tsconfig.app.json` and `vite.config.ts`.
- **`src/ui/`:**
  - `LibraryScreen.tsx`, `ControlBar.tsx`, `UpdatePrompt.tsx` and the practice screen's floating controls are rewritten on the new components.
  - The overflow logic is a pure, unit-tested function plus a small measuring hook.
- **`src/index.css`:** chrome styles move to Tailwind utilities and theme tokens. The score and keyboard rules stay, protected from Tailwind's base reset.
- **Tests:** `scripts/smoke.mjs` and `scripts/follow-check.mjs` find a few controls by their visible text (🔁 2–3, On/Off, Follow ▸, Delete), and those selectors change. New checks cover the bar at 774 × 253 and in portrait (369 px wide).
- **Bundle and offline:** the bundle grows by tens of KB, which is small next to the 8 MB Verovio worker. There are no new runtime assets, and nothing changes for offline use.
