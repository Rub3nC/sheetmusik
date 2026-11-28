import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, LocateFixed } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { loadPiano } from '../audio/piano'
import {
  clampTempoPct,
  displayedBpm,
  loopQ,
  playFromQ,
  returnPositionQ,
  silentStaff,
} from '../audio/playbackLogic'
import { Player, type PlayerState } from '../audio/player'
import { KeyboardView } from '../keyboard/keyboardView'
import { spanFor } from '../keyboard/layout'
import {
  DEFAULT_SETTINGS,
  withDefaults,
  type PracticeSettings,
  type ScoreRecord,
} from '../library/db'
import { library } from '../library/instance'
import { engraveScore } from '../score/engineClient'
import { ScoreDisplay } from '../score/scoreDisplay'
import { ActiveIndex, barIndexAt, tempoAt } from '../score/time'
import { buildTimeline, type Timeline } from '../score/timeline'
import { ZOOM_MAX, ZOOM_STEP } from '../score/zoom'
import { ControlBar, type LoopSelecting } from './ControlBar'
import { useFullscreen } from './useFullscreen'
import { useWakeLock } from './useWakeLock'

interface Loaded {
  record: ScoreRecord
  svg: string
  timeline: Timeline
}

export function PracticeScreen({ scoreId, onBack }: { scoreId: string; onBack: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [settings, setSettings] = useState<PracticeSettings>(DEFAULT_SETTINGS)
  const [pianoReady, setPianoReady] = useState(false)
  const [playerState, setPlayerState] = useState<PlayerState>('stopped')
  const [startBar, setStartBar] = useState<number | null>(null)
  const [loopSelecting, setLoopSelecting] = useState<LoopSelecting>(null)
  const [following, setFollowing] = useState(true)
  const [currentBar, setCurrentBar] = useState(0)
  /** Count-in beat being heard (1…N), or null when not counting in. */
  const [countInBeat, setCountInBeat] = useState<number | null>(null)

  const scoreRef = useRef<HTMLDivElement>(null)
  const keyboardRef = useRef<HTMLDivElement>(null)
  const displayRef = useRef<ScoreDisplay | null>(null)
  const keyboardViewRef = useRef<KeyboardView | null>(null)
  const playerRef = useRef<Player | null>(null)
  const followingRef = useRef(true)
  /** Staff the user plays (hand practice), read by the frame loop. */
  const silentRef = useRef<1 | 2 | null>(null)
  const startBarRef = useRef<number | null>(null)
  useEffect(() => {
    followingRef.current = following
    startBarRef.current = startBar
  }, [following, startBar])

  const [zoom, setZoom] = useState(1)
  const [minZoom, setMinZoom] = useState(1)
  const fullscreen = useFullscreen()

  useWakeLock(true)

  // Load and engrave the score.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const record = await library.open(scoreId)
      if (!record) return setError('This score is no longer in the library.')
      try {
        const raw = await engraveScore({
          kind: record.kind,
          data: typeof record.data === 'string' ? record.data : record.data.slice(0),
        })
        if (cancelled) return
        setSettings(withDefaults(record.settings))
        setLoaded({ record, svg: raw.svg, timeline: buildTimeline(raw) })
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [scoreId])

  // Piano samples.
  useEffect(() => {
    loadPiano().then(
      () => setPianoReady(true),
      () => setError('Could not load the piano sound.'),
    )
  }, [])

  // Persist settings (debounced) and flush when leaving.
  const saver = useMemo(() => library.settingsSaver(scoreId), [scoreId])
  useEffect(() => () => void saver.flush(), [saver])
  const updateSettings = useCallback(
    (patch: Partial<PracticeSettings>) =>
      setSettings((s) => {
        const next = { ...s, ...patch }
        saver.save(next)
        return next
      }),
    [saver],
  )

  const timeline = loaded?.timeline

  // Keyboard look-ahead: pitch range of bars i and i+1.
  const barRanges = useMemo(() => {
    if (!timeline) return []
    const per = timeline.bars.map(() => ({ min: Infinity, max: -Infinity }))
    for (const n of timeline.notes) {
      const i = barIndexAt(timeline.bars, n.onQ)
      per[i].min = Math.min(per[i].min, n.midi)
      per[i].max = Math.max(per[i].max, n.midi)
    }
    return per.map((r, i) => {
      const next = per[i + 1] ?? r
      const min = Math.min(r.min, next.min)
      const max = Math.max(r.max, next.max)
      return Number.isFinite(min) ? spanFor(min, max) : null
    })
  }, [timeline])

  // Build display, keyboard and player; run the sync loop.
  useEffect(() => {
    if (!loaded || !scoreRef.current || !keyboardRef.current) return
    const { timeline: t, svg } = loaded
    const display = new ScoreDisplay(scoreRef.current, svg, t, loaded.record.settings.zoom ?? 1)
    setZoom(display.zoomLevel)
    setMinZoom(display.minZoom)
    display.onZoomChange = (z) => {
      setZoom(z)
      updateSettings({ zoom: z })
    }
    const keyboard = new KeyboardView(keyboardRef.current)
    const player = new Player(t)
    displayRef.current = display
    keyboardViewRef.current = keyboard
    playerRef.current = player
    player.onStateChange = setPlayerState
    player.onEnded = () => {
      const sb = startBarRef.current
      player.stopAt(sb !== null ? t.bars[sb].startQ : 0)
    }

    const headIndex = new ActiveIndex(t.noteheads)
    const noteIndex = new ActiveIndex(t.notes)
    const initialRange = barRanges[0]
    if (initialRange) {
      keyboard.showRange(initialRange)
      keyboard.snap()
    }

    let raf = 0
    let last = performance.now()
    let lastBar = -1
    let lastBeat: number | null = null
    const frame = (now: number) => {
      // Schedule the next frame first: one failing frame must never freeze the display.
      raf = requestAnimationFrame(frame)
      const dt = (now - last) / 1000
      last = now
      try {
        const q = player.positionQ()
        const beat = player.countInBeat()
        // During a count-in nothing sounds yet: the cursor waits at the start and nothing lights.
        const playing = player.state === 'playing' && beat === null
        display.setActive(playing ? headIndex.at(q).map((s) => s.id) : [])
        // Hand practice: the silent staff's notes are the user's to play, shown as outlines.
        const active = playing ? noteIndex.at(q) : []
        const silent = silentRef.current
        keyboard.setSounding(
          silent ? active.filter((n) => n.staff !== silent) : active,
          silent ? active.filter((n) => n.staff === silent) : [],
        )
        if (beat !== lastBeat) {
          lastBeat = beat
          setCountInBeat(beat || null)
        }
        const bar = barIndexAt(t.bars, q)
        keyboard.showRange(barRanges[bar] ?? null)
        keyboard.tick(dt)
        display.setCursor(q)
        if (playing && followingRef.current) display.follow(q)
        if (bar !== lastBar) {
          lastBar = bar
          setCurrentBar(bar)
        }
      } catch (err) {
        console.error('Sync frame failed', err)
      }
    }
    raf = requestAnimationFrame(frame)

    const onResize = () => display.refit()
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      player.dispose()
      displayRef.current = null
      keyboardViewRef.current = null
      playerRef.current = null
    }
  }, [loaded, barRanges, updateSettings])

  // Apply settings to the live objects.
  useEffect(() => {
    displayRef.current?.setNamesVisible(settings.showNames)
    keyboardViewRef.current?.setNamesVisible(settings.showNames)
  }, [settings.showNames, loaded])

  useEffect(() => {
    playerRef.current?.setTempoFactor(settings.tempoPct / 100)
  }, [settings.tempoPct, loaded])

  useEffect(() => {
    const player = playerRef.current
    player?.setMetronome(settings.metronome)
    player?.setCountIn(settings.countIn)
    player?.setAccent(settings.accent)
  }, [settings.metronome, settings.countIn, settings.accent, loaded])

  const handAvailable = (timeline?.staffCount ?? 0) === 2
  useEffect(() => {
    const silent = timeline ? silentStaff(settings.hand, timeline.staffCount) : null
    silentRef.current = silent
    playerRef.current?.setSilentStaff(silent)
  }, [settings.hand, timeline, loaded])

  useEffect(() => {
    const t = loaded?.timeline
    if (!t) return
    const loop = settings.loop
    displayRef.current?.setLoop(loop, loop?.enabled ?? false)
    playerRef.current?.setLoop(loop?.enabled && !loopSelecting ? loopQ(t, loop) : null)
  }, [settings.loop, loopSelecting, loaded])

  useEffect(() => {
    displayRef.current?.setStartBar(startBar)
  }, [startBar, loaded])

  // User scrolling the score pauses auto-follow.
  useEffect(() => {
    const el = scoreRef.current
    if (!el || !loaded) return
    // A user scroll is a finger drag or a recent wheel/trackpad gesture. It always wins over
    // our own follow scrolling, so a swipe during a page turn still pauses follow.
    let touching = false
    let dragged = false
    let wheelAt = 0
    let lastLeft = el.scrollLeft
    const down = () => {
      touching = true
      dragged = false
    }
    const move = () => {
      if (touching) dragged = true
    }
    const up = () => (touching = false)
    const mouseDown = () => {
      touching = true
      dragged = true
    }
    const wheel = () => (wheelAt = performance.now())
    const scroll = () => {
      const display = displayRef.current
      const horizontal = Math.abs(el.scrollLeft - lastLeft) > 2
      lastLeft = el.scrollLeft
      if (!display || display.isPinching() || !horizontal) return
      const userScroll = (touching && dragged) || performance.now() - wheelAt < 300
      if (!userScroll) return
      display.cancelProgrammaticScroll()
      if (playerRef.current?.state === 'playing') setFollowing(false)
    }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchmove', move, { passive: true })
    el.addEventListener('touchend', up)
    el.addEventListener('mousedown', mouseDown)
    window.addEventListener('mouseup', up)
    el.addEventListener('wheel', wheel, { passive: true })
    el.addEventListener('scroll', scroll, { passive: true })
    return () => {
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', up)
      el.removeEventListener('mousedown', mouseDown)
      window.removeEventListener('mouseup', up)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('scroll', scroll)
    }
  }, [loaded])

  // --- Actions ---
  const onScoreClick = (e: React.MouseEvent) => {
    const display = displayRef.current
    const player = playerRef.current
    if (!display || !player || !timeline) return
    const bar = display.barAtClientX(e.clientX)
    if (bar === null) return
    if (loopSelecting === 'start') {
      updateSettings({ loop: { startBar: bar, endBar: bar, enabled: false } })
      setLoopSelecting('end')
      return
    }
    if (loopSelecting === 'end' && settings.loop) {
      updateSettings({ loop: { startBar: settings.loop.startBar, endBar: bar, enabled: true } })
      setLoopSelecting(null)
      return
    }
    setStartBar(bar)
    const q = timeline.bars[bar].startQ
    if (player.state === 'playing') player.seek(q)
    else player.stopAt(q)
  }

  const onPlayPause = () => {
    const player = playerRef.current
    if (!player || !timeline) return
    if (player.state === 'playing') return player.pause()
    const loop = settings.loop && !loopSelecting ? settings.loop : null
    player.play(
      playFromQ(
        timeline,
        player.positionQ(),
        loop,
        loop?.enabled ?? false,
        player.state === 'paused',
      ),
    )
    setFollowing(true)
  }

  const onReturn = () => {
    const player = playerRef.current
    if (!player || !timeline) return
    const q = returnPositionQ(
      timeline,
      settings.loop,
      (settings.loop?.enabled ?? false) && !loopSelecting,
      startBar,
    )
    if (player.state === 'playing') player.seek(q)
    else player.stopAt(q)
    displayRef.current?.scrollToBar(barIndexAt(timeline.bars, q))
    setFollowing(true)
  }

  const onZoom = (direction: 1 | -1 | 0) => {
    const display = displayRef.current
    if (!display) return
    const target =
      direction === 0 ? 1 : display.zoomLevel * (direction > 0 ? ZOOM_STEP : 1 / ZOOM_STEP)
    const z = display.setZoom(target)
    setZoom(z)
    updateSettings({ zoom: z })
  }

  const onLoopMode = () => {
    if (loopSelecting) {
      // Cancel selection; keep a single-bar loop if only the start was chosen.
      if (loopSelecting === 'end' && settings.loop)
        updateSettings({ loop: { ...settings.loop, enabled: true } })
      setLoopSelecting(null)
    } else {
      setLoopSelecting('start')
    }
  }

  if (error) {
    return (
      <div className="flex flex-col items-start gap-4 p-6">
        <p role="alert">{error}</p>
        <Button size="touch" variant="outline" onClick={onBack}>
          <ChevronLeft />
          Back to library
        </Button>
      </div>
    )
  }

  const scoreQpm = timeline ? tempoAt(timeline.tempos, timeline.bars[currentBar]?.startQ ?? 0) : 100

  return (
    <div className="practice">
      <div className="rotate-hint">Rotate your phone to landscape for the best view.</div>
      {loaded ? (
        <ControlBar
          title={loaded.timeline.title || loaded.record.title}
          playerState={playerState}
          pianoReady={pianoReady}
          tempoPct={settings.tempoPct}
          bpm={displayedBpm(scoreQpm, settings.tempoPct)}
          loop={settings.loop}
          loopSelecting={loopSelecting}
          bars={timeline?.bars ?? []}
          showNames={settings.showNames}
          onBack={onBack}
          onPlayPause={onPlayPause}
          onReturn={onReturn}
          onTempo={(pct) => updateSettings({ tempoPct: clampTempoPct(pct) })}
          onLoopMode={onLoopMode}
          onLoopToggle={() =>
            settings.loop &&
            updateSettings({ loop: { ...settings.loop, enabled: !settings.loop.enabled } })
          }
          onLoopClear={() => {
            updateSettings({ loop: null })
            setLoopSelecting(null)
          }}
          onNames={() => updateSettings({ showNames: !settings.showNames })}
          canZoomIn={zoom < ZOOM_MAX - 1e-6}
          canZoomOut={zoom > minZoom + 1e-6}
          fullscreen={fullscreen}
          onZoom={onZoom}
          onFullscreen={fullscreen.toggle}
          metronome={{
            metronome: settings.metronome,
            countIn: settings.countIn,
            accent: settings.accent,
          }}
          onMetronome={updateSettings}
          hand={handAvailable ? settings.hand : 'both'}
          handAvailable={handAvailable}
          onHand={(hand) => updateSettings({ hand })}
        />
      ) : (
        <div className="controls bg-card border-border flex h-[52px] items-center gap-1 border-b px-1.5">
          <Button variant="ghost" size="icon-touch" aria-label="Back to library" onClick={onBack}>
            <ChevronLeft />
          </Button>
          <span className="text-muted-foreground pl-1 text-sm">Loading…</span>
        </div>
      )}
      <div className="score-wrap">
        <div
          className={`score-area ${loopSelecting ? 'selecting' : ''}`}
          ref={scoreRef}
          onClick={onScoreClick}
        >
          {!loaded && <div className="loading">Engraving score…</div>}
        </div>
        {loopSelecting && (
          <div
            className="loop-hint bg-primary text-primary-foreground pointer-events-none absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap shadow-md"
            role="status"
          >
            {loopSelecting === 'start' ? 'Tap the first bar of the loop' : 'Tap the last bar'}
          </div>
        )}
        {playerState === 'playing' && !following && (
          <Button
            size="touch"
            className="absolute right-2.5 bottom-2.5 z-10 shadow-lg"
            onClick={() => {
              setFollowing(true)
              const player = playerRef.current
              if (player) displayRef.current?.follow(player.positionQ(), true)
            }}
          >
            <LocateFixed />
            Follow
          </Button>
        )}
        {countInBeat !== null && (
          <div className="count-in" aria-live="off" data-beat={countInBeat} key={countInBeat}>
            {countInBeat}
          </div>
        )}
      </div>
      <div className="keyboard-area" ref={keyboardRef} />
    </div>
  )
}
