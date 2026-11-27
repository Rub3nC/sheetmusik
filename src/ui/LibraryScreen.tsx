import { useCallback, useEffect, useRef, useState } from 'react'
import type { ScoreSummary } from '../library/db'
import { importScoreFile } from '../library/importScore'
import { library } from '../library/instance'
import { engraveScore } from '../score/engineClient'

export function LibraryScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const [scores, setScores] = useState<ScoreSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const refresh = useCallback(() => library.list().then(setScores), [])
  useEffect(() => {
    void refresh()
  }, [refresh])

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setError(null)
    setBusy(true)
    const errors: string[] = []
    for (const file of files) {
      try {
        await importScoreFile(file, library, engraveScore)
      } catch (e) {
        errors.push(e instanceof Error ? e.message : String(e))
      }
    }
    setBusy(false)
    if (errors.length) setError(errors.join('\n'))
    if (fileInput.current) fileInput.current.value = ''
    await refresh()
  }

  const importButton = (
    <button className="primary" onClick={() => fileInput.current?.click()} disabled={busy}>
      {busy ? 'Importing…' : 'Import MusicXML'}
    </button>
  )

  return (
    <div className="library">
      <header className="library-header">
        <h1>Sheetmusik</h1>
        {importButton}
        {/* No `accept` filter: Android greys out .musicxml/.mxl files it has no MIME type for. We validate instead. */}
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          onChange={(e) => void onFiles(e.target.files)}
        />
      </header>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {scores === null ? null : scores.length === 0 ? (
        <div className="empty">
          <p>No scores yet.</p>
          <p className="hint">
            Import a MusicXML file (.musicxml, .xml or .mxl) to start practising.
          </p>
          {importButton}
        </div>
      ) : (
        <ul className="score-list">
          {scores.map((s) => (
            <li key={s.id}>
              <button className="score-open" onClick={() => onOpen(s.id)}>
                <span className="score-title">{s.title}</span>
                <span className="score-meta">{s.fileName}</span>
              </button>
              {confirmId === s.id ? (
                <span className="confirm">
                  <button onClick={() => setConfirmId(null)}>Cancel</button>
                  <button
                    className="danger"
                    onClick={async () => {
                      await library.delete(s.id)
                      setConfirmId(null)
                      await refresh()
                    }}
                  >
                    Delete
                  </button>
                </span>
              ) : (
                <button
                  className="icon"
                  aria-label={`Delete ${s.title}`}
                  onClick={() => setConfirmId(s.id)}
                >
                  🗑
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
