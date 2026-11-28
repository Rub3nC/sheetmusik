import { useState } from 'react'
import type { LoopSetting } from '../library/db'
import type { PlayerState } from '../audio/player'
import { TEMPO_MAX, TEMPO_MIN, TEMPO_STEP } from '../audio/playbackLogic'
import type { Bar } from '../score/timeline'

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
}

export interface MetronomeSwitches {
  metronome: boolean
  countIn: boolean
  accent: boolean
}

export function ControlBar(p: Props) {
  const playing = p.playerState === 'playing'
  const loopLabel = p.loop
    ? `${p.bars[Math.min(p.loop.startBar, p.loop.endBar)]?.number}–${p.bars[Math.max(p.loop.startBar, p.loop.endBar)]?.number}`
    : null

  const [panel, setPanel] = useState<{ left: number; top: number } | null>(null)
  const m = p.metronome
  const anyOn = m.metronome || m.countIn

  return (
    <>
      <div className="controls">
        <button className="icon" aria-label="Back to library" onClick={p.onBack}>
          ‹
        </button>
        <button className="icon" aria-label="Return to start" onClick={p.onReturn}>
          ⏮
        </button>
        <button
          className="icon play"
          aria-label={playing ? 'Pause' : 'Play'}
          onClick={p.onPlayPause}
          disabled={!p.pianoReady}
          title={p.pianoReady ? undefined : 'Loading piano…'}
        >
          {!p.pianoReady ? <span className="spinner" aria-hidden /> : playing ? '⏸' : '▶'}
        </button>

        <div className="group tempo" aria-label="Tempo">
          <button
            className="icon"
            aria-label="Slower"
            onClick={() => p.onTempo(p.tempoPct - TEMPO_STEP)}
            disabled={p.tempoPct <= TEMPO_MIN}
          >
            −
          </button>
          <button
            className="tempo-value"
            onClick={() => p.onTempo(100)}
            aria-label="Reset tempo to 100%"
          >
            <span>{p.tempoPct}%</span>
            <small>♩={p.bpm}</small>
          </button>
          <button
            className="icon"
            aria-label="Faster"
            onClick={() => p.onTempo(p.tempoPct + TEMPO_STEP)}
            disabled={p.tempoPct >= TEMPO_MAX}
          >
            +
          </button>
        </div>

        <div className="group loop">
          <button
            className={`loop-mode ${p.loopSelecting ? 'selecting' : ''}`}
            onClick={p.onLoopMode}
            aria-label="Choose loop bars"
          >
            🔁{' '}
            {p.loopSelecting === 'start'
              ? 'Tap first bar'
              : p.loopSelecting === 'end'
                ? 'Tap last bar'
                : (loopLabel ?? 'Loop')}
          </button>
          {p.loop && !p.loopSelecting && (
            <>
              <button
                className={`toggle ${p.loop.enabled ? 'on' : ''}`}
                onClick={p.onLoopToggle}
                aria-pressed={p.loop.enabled}
              >
                {p.loop.enabled ? 'On' : 'Off'}
              </button>
              <button className="icon" aria-label="Clear loop" onClick={p.onLoopClear}>
                ✕
              </button>
            </>
          )}
        </div>

        <button
          className={`toggle names ${p.showNames ? 'on' : ''}`}
          onClick={p.onNames}
          aria-pressed={p.showNames}
        >
          (G)
        </button>

        <button
          className={`toggle metronome-button ${anyOn ? 'on' : ''}`}
          aria-label="Metronome settings"
          aria-expanded={panel !== null}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setPanel(panel ? null : { left: r.left, top: r.bottom + 4 })
          }}
        >
          <MetronomeIcon />
        </button>

        <div className="group zoom" aria-label="Zoom">
          <button
            className="icon"
            aria-label="Zoom out"
            onClick={() => p.onZoom(-1)}
            disabled={!p.canZoomOut}
          >
            −
          </button>
          <button className="icon" aria-label="Fit staves" onClick={() => p.onZoom(0)}>
            🔍
          </button>
          <button
            className="icon"
            aria-label="Zoom in"
            onClick={() => p.onZoom(1)}
            disabled={!p.canZoomIn}
          >
            +
          </button>
        </div>

        {p.fullscreen.supported && (
          <button
            className="icon"
            aria-label={p.fullscreen.active ? 'Exit full screen' : 'Full screen'}
            onClick={p.onFullscreen}
          >
            {p.fullscreen.active ? '⤡' : '⛶'}
          </button>
        )}

        <span className="title">{p.title}</span>
      </div>
      {panel && (
        <>
          <div className="panel-backdrop" onPointerDown={() => setPanel(null)} />
          <div
            className="metronome-panel"
            role="group"
            aria-label="Metronome"
            style={{ left: Math.min(panel.left, window.innerWidth - 248), top: panel.top }}
          >
            <Switch
              label="Metronome"
              hint="tick on every beat"
              on={m.metronome}
              onChange={(v) => p.onMetronome({ metronome: v })}
            />
            <Switch
              label="Count-in"
              hint="1-2-3-4, then play"
              on={m.countIn}
              onChange={(v) => p.onMetronome({ countIn: v })}
            />
            <Switch
              label="Accent"
              hint="louder beat 1"
              on={m.accent}
              onChange={(v) => p.onMetronome({ accent: v })}
            />
          </div>
        </>
      )}
    </>
  )
}

function Switch(p: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      className={`switch ${p.on ? 'on' : ''}`}
      role="switch"
      aria-checked={p.on}
      aria-label={p.label}
      onClick={() => p.onChange(!p.on)}
    >
      <span className="switch-text">
        <span>{p.label}</span>
        <small>{p.hint}</small>
      </span>
      <span className="switch-track" aria-hidden />
    </button>
  )
}

function MetronomeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M9 3h6l4 18H5L9 3Z M7.2 15h9.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M12 15 17 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
