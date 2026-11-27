import { useRegisterSW } from 'virtual:pwa-register/react'

/** Prompt-to-update: a new deploy never silently replaces the working offline version. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <div className="update-prompt" role="status">
      <span>A new version is available.</span>
      <button className="primary" onClick={() => void updateServiceWorker(true)}>
        Reload
      </button>
      <button onClick={() => setNeedRefresh(false)}>Later</button>
    </div>
  )
}
