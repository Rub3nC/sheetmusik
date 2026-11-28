# Sheetmusik

A personal piano-practice app for an Android phone on the piano's music stand. It loads a MusicXML score, shows it as one scrolling line, plays it with a sampled piano, labels notes with letter names, loops bars, changes tempo, and lights up the keys on an on-screen keyboard.

The metronome button (next to `(G)`) opens three switches, saved per score:

- **Metronome**: a click on every beat while the music plays. Beats follow the time signature (4/4 → 4, 6/8 → 6, 7/8 → 7).
- **Count-in**: one bar of clicks (1-2-3-4) before playback starts, in the meter and tempo of the start bar. Pause cancels it.
- **Accent**: a higher, louder click on beat 1 of each bar.

**Hand practice**: the **L R** button (next to `G`) chooses who plays what. Tap it to cycle:

- **Both**: the app plays everything.
- **Right**: you play the right hand (upper staff). The app plays only the left hand, and your notes show as **outlined** blue keys.
- **Left**: you play the left hand. The app plays only the right hand, and your notes show as outlined orange keys.

On the keyboard, filled means the app is playing it; outlined means it's yours to play. The button is disabled for scores without exactly two staves, and the choice is saved per score.

Planning lives in `openspec/` (see `openspec/changes/add-practice-player/` and `openspec/changes/add-metronome/`).

## Commands

| Command           | What it does                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`     | Dev server at http://localhost:5173                                                                                           |
| `npm run build`   | Type-check and production build into `dist/`                                                                                  |
| `npm run preview` | Serve the production build at http://localhost:4173                                                                           |
| `npm test`        | Unit tests (Vitest)                                                                                                           |
| `npm run lint`    | Lint (oxlint)                                                                                                                 |
| `npm run format`  | Format with Prettier                                                                                                          |
| `npm run e2e`     | Build, then run headless browser checks (phone-landscape emulation): practice flow, follow/keyboard, offline + installability |

## Deploying (GitHub Pages)

Every push to `main` runs `.github/workflows/deploy.yml`. It lints, checks formatting, runs the unit tests, builds with `BASE_PATH=/<repo>/`, and publishes `dist/` to GitHub Pages. The app is then at `https://<user>.github.io/<repo>/`. On the phone, open that address in Chrome and choose **⋮ → Install app**. After the first load it works offline.

One-time setup: in the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.

To check a Pages build locally, run `BASE_PATH=/sheetmusik/ npm run build` and serve `dist/` under `/sheetmusik/`.

## Developing on the phone

The service worker, Screen Wake Lock, and audio need a secure context. The phone therefore loads the dev server as `localhost` through USB port forwarding, rather than over the LAN IP:

1. On the phone, enable **Developer options → USB debugging**, then connect it by USB and accept the prompt.
2. Check that it's visible: `adb devices` should list it as `device`.
3. Forward the port (one command): `adb reverse tcp:5173 tcp:5173`
4. In another terminal, start the dev server (it keeps running): `npm run dev -- --host`
5. On the phone, open Chrome at `http://localhost:5173`.
6. To debug, open `chrome://inspect/#devices` in desktop Chrome and click **inspect** under the phone's tab. You get its console, network panel, and a live screen mirror.

`adb reverse` lasts until the phone is unplugged, so re-run step 3 after reconnecting. To test the production build (including offline/PWA behaviour), use `npm run build && npm run preview` and `adb reverse tcp:4173 tcp:4173`.

## Project layout

- `src/score/`: Verovio engine (in a Web Worker), the `Timeline` model (notes, bars with time signatures, tempo, labels, ties), beats, time maths, and the score display (labels, highlights, loop/start markers, follow scrolling).
- `src/audio/`: shared sampled piano, synthesised metronome click, Tone.js `Player` (Transport ticks = score position, metronome and count-in), and pure playback rules.
- `src/keyboard/`: the on-screen keyboard and its viewport planning.
- `src/library/`: IndexedDB library and MusicXML import.
- `src/ui/`: React screens (library, practice, control bar), the control bar's overflow plan (`toolbarPlan.ts`, `useToolbarLayout.ts`), wake lock, and the update toast.
- `src/components/ui/`: shadcn/ui components (our copies; edit freely). `src/index.css` holds the theme tokens.
- `test/`: unit tests and MusicXML fixtures (`marriage-damour-1-4.musicxml` is bars 1–4 of the reference piece).
- `scripts/`: headless browser checks used by `npm run e2e`.

## UI components

The app chrome uses [shadcn/ui](https://ui.shadcn.com) (Radix primitives on Tailwind CSS v4) with [Lucide](https://lucide.dev) icons. There are no emoji icons. The theme is always dark with a teal primary (`--primary` in `src/index.css`). The score and keyboard keep their own unlayered CSS, so Tailwind's base styles don't touch them.

- Add a component: `npx shadcn@latest add tooltip`. This writes `src/components/ui/tooltip.tsx`.
- Buttons in the app use the `touch` / `icon-touch` sizes (44 px).
- The control bar never scrolls. Controls that don't fit move into the ⋯ menu in the order given in `src/ui/toolbarPlan.ts`.

## Credits

Piano samples: Salamander Grand Piano V3 by Alexander Holm (CC BY 3.0), as distributed by Tone.js. See `public/samples/salamander/LICENSE.txt`.
