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
  following: boolean
  canZoomIn: boolean
  canZoomOut: boolean
  fullscreen: { supported: boolean; active: boolean }
  onBack: () => void
  onPlayPause: () => void
  onReturn: () => void
  onTempo: (pct: number) => void
  onLoopMode: () => void
  onLoopToggle: () => void
  onLoopClear: () => void
  onNames: () => void
  onFollow: () => void
  onZoom: (direction: 1 | -1 | 0) => void
  onFullscreen: () => void
}

export function ControlBar(p: Props) {
  const playing = p.playerState === 'playing'
  const loopLabel = p.loop
    ? `${p.bars[Math.min(p.loop.startBar, p.loop.endBar)]?.number}–${p.bars[Math.max(p.loop.startBar, p.loop.endBar)]?.number}`
    : null

  return (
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

      {playing && !p.following && (
        <button className="follow" onClick={p.onFollow}>
          Follow ▸
        </button>
      )}
      <span className="title">{p.title}</span>
    </div>
  )
}
