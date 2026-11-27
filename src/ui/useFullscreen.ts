import { useCallback, useEffect, useState } from 'react'

/** Full-screen toggle for the whole app. Unsupported (null) when already full screen as an installed app. */
export function useFullscreen(): { supported: boolean; active: boolean; toggle: () => void } {
  // Chrome also reports display-mode: fullscreen while *we* are in element full screen, so decide
  // "installed app already full screen" once, before any request.
  const [installedFullscreen] = useState(
    () =>
      !document.fullscreenElement && !!window.matchMedia?.('(display-mode: fullscreen)').matches,
  )
  const supported = !!document.fullscreenEnabled && !installedFullscreen
  const [active, setActive] = useState(() => !!document.fullscreenElement)

  useEffect(() => {
    const onChange = () => setActive(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggle = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
      return
    }
    document.documentElement
      .requestFullscreen({ navigationUI: 'hide' })
      .then(() => {
        // Best effort: only allowed in full screen, and not on every device.
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (o: string) => Promise<void>
        }
        return orientation.lock?.('landscape')
      })
      .catch(() => {})
  }, [])

  return { supported, active, toggle }
}
