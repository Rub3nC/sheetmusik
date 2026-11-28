import { useRef, type ReactNode } from 'react'
import {
  ChevronLeft,
  Ellipsis,
  LoaderCircle,
  Maximize,
  Metronome,
  Minimize,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  Scan,
  SkipBack,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { cn } from 'cn'
import type { LoopSetting } from '../library/db'
import type { PlayerState } from '../audio/player'
import { TEMPO_MAX, TEMPO_MIN, TEMPO_STEP, nextHand, type Hand } from '../audio/playbackLogic'
import type { Bar } from '../score/timeline'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Toggle } from '@/components/ui/toggle'
import { Switch } from '@/components/ui/switch'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { OverflowGroup } from './toolbarPlan'
import { useToolbarLayout } from './useToolbarLayout'

export type LoopSelecting = null | 'start' | 'end'

interface Props {
  title: string
  playerState: PlayerState
  pianoReady: boolean
  tempoPct: number
  bpm: number
  loop: LoopSetting | null
  loopSelecting: LoopSelecting
  bars: Bar[]
  showNames: boolean
  canZoomIn: boolean
  canZoomOut: boolean
  fullscreen: { supported: boolean; active: boolean }
  metronome: MetronomeSwitches
  onBack: () => void
  onPlayPause: () => void
  onReturn: () => void
  onTempo: (pct: number) => void
  onLoopMode: () => void
  onLoopToggle: () => void
  onLoopClear: () => void
  onNames: () => void
  onZoom: (direction: 1 | -1 | 0) => void
  onFullscreen: () => void
  onMetronome: (change: Partial<MetronomeSwitches>) => void
  /** Hand practice: which hand the user plays ('both' = the app plays everything). */
  hand: Hand
  /** False for scores without exactly two staves. */
  handAvailable: boolean
  onHand: (hand: Hand) => void
}

const HAND_LABEL: Record<Hand, string> = {
  both: 'Hands: both',
  right: 'Hands: you play right',
  left: 'Hands: you play left',
}
const HAND_UNAVAILABLE = 'Hands: needs a two-staff piano score'
const HAND_CHOICES: { value: Hand; label: string }[] = [
  { value: 'both', label: 'Both hands' },
  { value: 'right', label: 'Right hand — you play' },
  { value: 'left', label: 'Left hand — you play' },
]

/** L and R, each filled when the app plays that hand and outlined when the user plays it. */
function HandLetters({ hand, disabled }: { hand: Hand; disabled: boolean }) {
  const letter = (text: 'L' | 'R', colour: string, yours: boolean) => (
    <span
      className={cn(
        'flex size-6 items-center justify-center rounded-md text-sm font-bold',
        disabled && 'opacity-40',
      )}
      style={
        yours
          ? { boxShadow: `inset 0 0 0 2px var(${colour})`, color: `var(${colour})` }
          : { background: `var(${colour})`, color: '#fff' }
      }
    >
      {text}
    </span>
  )
  return (
    <span className="flex items-center gap-1">
      {letter('L', '--lh', hand === 'left')}
      {letter('R', '--rh', hand === 'right')}
    </span>
  )
}

export interface MetronomeSwitches {
  metronome: boolean
  countIn: boolean
  accent: boolean
}

const METRONOME_SWITCHES: { key: keyof MetronomeSwitches; label: string; hint: string }[] = [
  { key: 'metronome', label: 'Metronome', hint: 'tick on every beat' },
  { key: 'countIn', label: 'Count-in', hint: '1-2-3-4, then play' },
  { key: 'accent', label: 'Accent', hint: 'louder beat 1' },
]

/** Keep a menu open when an item is chosen (zoom steps, checkboxes). */
const keepOpen = (e: Event) => e.preventDefault()

interface Item {
  key: string
  group: OverflowGroup | null
  node: ReactNode
}

export function ControlBar(p: Props) {
  const playing = p.playerState === 'playing'
  const m = p.metronome
  const loopLabel = p.loop
    ? `${p.bars[Math.min(p.loop.startBar, p.loop.endBar)]?.number}–${p.bars[Math.max(p.loop.startBar, p.loop.endBar)]?.number}`
    : 'Loop'
  const hasLoop = !!p.loop && !p.loopSelecting

  /** The loop button; `iconOnly` on very narrow bars (the range stays marked on the score). */
  const loopButton = (iconOnly: boolean) => (
    <Button
      variant="ghost"
      size={iconOnly ? 'icon-touch' : 'touch'}
      className={cn(
        'loop-mode tabular-nums',
        p.loop?.enabled && !p.loopSelecting && 'bg-pressed text-pressed-foreground',
        p.loopSelecting && 'bg-primary text-primary-foreground animate-pulse',
      )}
      onClick={p.onLoopMode}
      aria-label="Choose loop bars"
      title={iconOnly && p.loop ? `Loop ${loopLabel}` : undefined}
    >
      <Repeat />
      {!iconOnly && loopLabel}
    </Button>
  )

  const items: Item[] = [
    {
      key: 'back',
      group: null,
      node: (
        <Button variant="ghost" size="icon-touch" aria-label="Back to library" onClick={p.onBack}>
          <ChevronLeft />
        </Button>
      ),
    },
    {
      key: 'return',
      group: 'edit',
      node: (
        <Button variant="ghost" size="icon-touch" aria-label="Return to start" onClick={p.onReturn}>
          <SkipBack />
        </Button>
      ),
    },
    {
      key: 'play',
      group: null,
      node: (
        <Button
          size="icon-touch"
          className="play"
          aria-label={playing ? 'Pause' : 'Play'}
          onClick={p.onPlayPause}
          disabled={!p.pianoReady}
          title={p.pianoReady ? undefined : 'Loading piano…'}
        >
          {!p.pianoReady ? (
            <LoaderCircle className="animate-spin" />
          ) : playing ? (
            <Pause className="fill-current" />
          ) : (
            <Play className="fill-current" />
          )}
        </Button>
      ),
    },
    {
      key: 'tempo',
      group: null,
      node: (
        <ButtonGroup aria-label="Tempo">
          <Button
            variant="outline"
            size="icon-touch"
            aria-label="Slower"
            onClick={() => p.onTempo(p.tempoPct - TEMPO_STEP)}
            disabled={p.tempoPct <= TEMPO_MIN}
          >
            <Minus />
          </Button>
          <Button
            variant="outline"
            size="touch"
            className="tempo-value min-w-16 flex-col gap-0 px-2 text-sm leading-tight tabular-nums"
            onClick={() => p.onTempo(100)}
            aria-label="Reset tempo to 100%"
          >
            <span>{p.tempoPct}%</span>
            <span className="text-muted-foreground text-[11px] font-normal">♩={p.bpm}</span>
          </Button>
          <Button
            variant="outline"
            size="icon-touch"
            aria-label="Faster"
            onClick={() => p.onTempo(p.tempoPct + TEMPO_STEP)}
            disabled={p.tempoPct >= TEMPO_MAX}
          >
            <Plus />
          </Button>
        </ButtonGroup>
      ),
    },
    {
      key: 'loop',
      group: null,
      node: loopButton(false),
    },
    ...(hasLoop
      ? [
          {
            key: 'loopSwitch',
            group: 'compact' as const,
            node: (
              <Switch
                aria-label="Loop on"
                checked={p.loop!.enabled}
                onCheckedChange={p.onLoopToggle}
                className="mx-1"
              />
            ),
          },
        ]
      : []),
    ...(hasLoop
      ? [
          {
            key: 'clear',
            group: 'edit' as const,
            node: (
              <Button
                variant="ghost"
                size="icon-touch"
                aria-label="Clear loop"
                onClick={p.onLoopClear}
              >
                <X />
              </Button>
            ),
          },
        ]
      : []),
    {
      key: 'names',
      group: 'practice',
      node: (
        <Toggle
          size="touch"
          className="names text-base font-bold"
          aria-label="Note names"
          pressed={p.showNames}
          onPressedChange={p.onNames}
        >
          G
        </Toggle>
      ),
    },
    {
      key: 'hand',
      group: 'practice',
      node: (
        <Button
          variant="ghost"
          size="touch"
          className="hand px-2"
          aria-label={p.handAvailable ? HAND_LABEL[p.hand] : HAND_UNAVAILABLE}
          title={p.handAvailable ? HAND_LABEL[p.hand] : HAND_UNAVAILABLE}
          disabled={!p.handAvailable}
          onClick={() => p.onHand(nextHand(p.hand))}
        >
          <HandLetters hand={p.handAvailable ? p.hand : 'both'} disabled={!p.handAvailable} />
        </Button>
      ),
    },
    {
      key: 'metronome',
      group: 'practice',
      node: (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon-touch"
              aria-label="Metronome settings"
              className={cn((m.metronome || m.countIn) && 'bg-pressed text-pressed-foreground')}
            >
              <Metronome />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="metronome-panel w-60 p-1.5" align="start" collisionPadding={8}>
            {METRONOME_SWITCHES.map((s) => (
              <label
                key={s.key}
                className="hover:bg-muted flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-md px-2.5"
              >
                <span className="flex flex-col leading-tight">
                  <span className="font-medium">{s.label}</span>
                  <span className="text-muted-foreground text-xs">{s.hint}</span>
                </span>
                <Switch
                  aria-label={s.label}
                  checked={m[s.key]}
                  onCheckedChange={(v) => p.onMetronome({ [s.key]: v })}
                />
              </label>
            ))}
          </PopoverContent>
        </Popover>
      ),
    },
    {
      key: 'zoom',
      group: 'zoom',
      node: (
        <ButtonGroup aria-label="Zoom">
          <Button
            variant="outline"
            size="icon-touch"
            aria-label="Zoom out"
            onClick={() => p.onZoom(-1)}
            disabled={!p.canZoomOut}
          >
            <ZoomOut />
          </Button>
          <Button
            variant="outline"
            size="icon-touch"
            aria-label="Fit staves"
            onClick={() => p.onZoom(0)}
          >
            <Scan />
          </Button>
          <Button
            variant="outline"
            size="icon-touch"
            aria-label="Zoom in"
            onClick={() => p.onZoom(1)}
            disabled={!p.canZoomIn}
          >
            <ZoomIn />
          </Button>
        </ButtonGroup>
      ),
    },
    ...(p.fullscreen.supported
      ? [
          {
            key: 'fullscreen',
            group: 'fullscreen' as const,
            node: (
              <Button
                variant="ghost"
                size="icon-touch"
                aria-label={p.fullscreen.active ? 'Exit full screen' : 'Full screen'}
                onClick={p.onFullscreen}
              >
                {p.fullscreen.active ? <Minimize /> : <Maximize />}
              </Button>
            ),
          },
        ]
      : []),
    {
      key: 'title',
      group: 'title',
      node: <span className="title text-muted-foreground truncate pl-1 text-sm">{p.title}</span>,
    },
  ]

  const barRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const { hidden, showMore } = useToolbarLayout(barRef, measureRef)
  const isHidden = (g: OverflowGroup | null) => !!g && hidden.has(g)

  return (
    <div className="relative">
      <div
        ref={barRef}
        className="controls bg-card border-border flex h-[52px] items-center gap-1 overflow-hidden border-b px-1.5"
      >
        {items
          .filter((i) => !isHidden(i.group))
          .map((i) => (
            <div
              key={i.key}
              data-item={i.key}
              className={cn(
                'flex shrink-0 items-center',
                i.key === 'title' && 'min-w-0 flex-1 shrink',
              )}
            >
              {i.key === 'loop' && hidden.has('compact') ? loopButton(true) : i.node}
            </div>
          ))}
        {showMore && (
          <MoreMenu
            p={p}
            hidden={hidden}
            hasLoop={hasLoop}
            className={hidden.has('title') ? 'ml-auto' : undefined}
          />
        )}
      </div>
      {/*
        Hidden copy at natural widths, for measuring only (not focusable, not announced). The
        zero-height clipping box keeps it from widening the page: mobile Chrome would otherwise
        grow the layout viewport to fit it and zoom the whole app out.
      */}
      <div
        aria-hidden
        inert
        className="pointer-events-none absolute inset-x-0 top-0 h-0 overflow-hidden"
      >
        <div ref={measureRef} className="invisible flex h-[52px] w-max items-center gap-1 px-1.5">
          {items.map((i) => (
            <div key={i.key} data-item={i.key} data-group={i.group ?? ''} className="flex shrink-0">
              {i.node}
            </div>
          ))}
          <div data-compact-for="loop" className="flex shrink-0">
            {loopButton(true)}
          </div>
        </div>
      </div>
    </div>
  )
}

/** The More menu holds exactly the groups that left the bar, with the same handlers. */
function MoreMenu({
  p,
  hidden,
  hasLoop,
  className,
}: {
  p: Props
  hidden: Set<OverflowGroup>
  hasLoop: boolean
  className?: string
}) {
  const m = p.metronome
  const sections: ReactNode[] = []
  if (hidden.has('zoom'))
    sections.push(
      <div key="zoom">
        <DropdownMenuItem onSelect={keepOpen} onClick={() => p.onZoom(-1)} disabled={!p.canZoomOut}>
          <ZoomOut /> Zoom out
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={keepOpen} onClick={() => p.onZoom(0)}>
          <Scan /> Fit staves
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={keepOpen} onClick={() => p.onZoom(1)} disabled={!p.canZoomIn}>
          <ZoomIn /> Zoom in
        </DropdownMenuItem>
      </div>,
    )
  if (hidden.has('fullscreen') && p.fullscreen.supported)
    sections.push(
      <DropdownMenuItem key="fullscreen" onClick={p.onFullscreen}>
        {p.fullscreen.active ? <Minimize /> : <Maximize />}
        {p.fullscreen.active ? 'Exit full screen' : 'Full screen'}
      </DropdownMenuItem>,
    )
  if (hidden.has('practice'))
    sections.push(
      <div key="practice">
        <DropdownMenuCheckboxItem
          checked={p.showNames}
          onSelect={keepOpen}
          onCheckedChange={p.onNames}
        >
          Note names
        </DropdownMenuCheckboxItem>
        <DropdownMenuRadioGroup
          value={p.handAvailable ? p.hand : 'both'}
          onValueChange={(v) => p.onHand(v as Hand)}
        >
          {HAND_CHOICES.map((c) => (
            <DropdownMenuRadioItem
              key={c.value}
              value={c.value}
              disabled={!p.handAvailable}
              onSelect={keepOpen}
            >
              {c.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {METRONOME_SWITCHES.map((s) => (
          <DropdownMenuCheckboxItem
            key={s.key}
            checked={m[s.key]}
            onSelect={keepOpen}
            onCheckedChange={(v) => p.onMetronome({ [s.key]: v })}
          >
            {s.label}
          </DropdownMenuCheckboxItem>
        ))}
      </div>,
    )
  if (hidden.has('compact') && hasLoop)
    sections.push(
      <DropdownMenuCheckboxItem
        key="compact"
        checked={p.loop!.enabled}
        onSelect={keepOpen}
        onCheckedChange={p.onLoopToggle}
      >
        Loop on
      </DropdownMenuCheckboxItem>,
    )
  if (hidden.has('edit'))
    sections.push(
      <div key="edit">
        <DropdownMenuItem onClick={p.onReturn}>
          <SkipBack /> Return to start
        </DropdownMenuItem>
        {hasLoop && (
          <DropdownMenuItem onClick={p.onLoopClear}>
            <X /> Clear loop
          </DropdownMenuItem>
        )}
      </div>,
    )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-touch"
          aria-label="More controls"
          className={cn('shrink-0', className)}
        >
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8} className="min-w-52">
        {sections.flatMap((s, i) =>
          i === 0 ? [s] : [<DropdownMenuSeparator key={`sep-${i}`} />, s],
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
