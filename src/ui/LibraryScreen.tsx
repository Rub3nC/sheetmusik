import { useCallback, useEffect, useRef, useState } from 'react'
import type { ScoreSummary } from '../library/db'
import { importScoreFile } from '../library/importScore'
import { library } from '../library/instance'
import { engraveScore } from '../score/engineClient'
import { FileMusic, LoaderCircle, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export function LibraryScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const [scores, setScores] = useState<ScoreSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<ScoreSummary | null>(null)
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
    <Button size="touch" onClick={() => fileInput.current?.click()} disabled={busy}>
      {busy ? <LoaderCircle className="animate-spin" /> : <FileMusic />}
      {busy ? 'Importing…' : 'Import MusicXML'}
    </Button>
  )

  return (
    <div className="library mx-auto max-w-3xl px-4 pt-3 pb-8">
      <header className="flex items-center justify-between gap-3 py-2">
        <h1 className="text-2xl font-semibold tracking-tight">Sheetmusik</h1>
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
        <p
          className="border-destructive bg-destructive/10 my-2 rounded-lg border px-3 py-2.5 whitespace-pre-line"
          role="alert"
        >
          {error}
        </p>
      )}
      {scores === null ? null : scores.length === 0 ? (
        <div className="mt-[15vh] flex flex-col items-center gap-2 text-center">
          <p className="text-lg">No scores yet.</p>
          <p className="text-muted-foreground mb-2">
            Import a MusicXML file (.musicxml, .xml or .mxl) to start practising.
          </p>
          {importButton}
        </div>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {scores.map((s) => (
            <li key={s.id} className="flex items-stretch gap-2">
              <button
                className="bg-card hover:bg-muted border-border flex min-h-14 flex-1 flex-col justify-center rounded-lg border px-4 py-2 text-left transition-colors"
                onClick={() => onOpen(s.id)}
              >
                <span className="font-medium">{s.title}</span>
                <span className="text-muted-foreground text-sm">{s.fileName}</span>
              </button>
              <Button
                variant="ghost"
                size="icon-touch"
                className="text-muted-foreground hover:text-destructive h-auto min-h-14 self-stretch"
                aria-label={`Delete ${s.title}`}
                onClick={() => setConfirm(s)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {confirm?.title}?</AlertDialogTitle>
            <AlertDialogDescription>
              The score and its practice settings are removed from this phone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel size="touch">Cancel</AlertDialogCancel>
            <AlertDialogAction
              size="touch"
              variant="destructive"
              onClick={async () => {
                if (!confirm) return
                await library.delete(confirm.id)
                setConfirm(null)
                await refresh()
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
