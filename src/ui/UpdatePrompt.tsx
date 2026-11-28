import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'

/** Prompt-to-update: a new deploy never silently replaces the working offline version. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    if (!needRefresh) return
    const id = toast('A new version is available.', {
      duration: Infinity,
      action: { label: 'Reload', onClick: () => void updateServiceWorker(true) },
      cancel: { label: 'Later', onClick: () => setNeedRefresh(false) },
    })
    return () => void toast.dismiss(id)
  }, [needRefresh, setNeedRefresh, updateServiceWorker])

  return <Toaster position="bottom-center" />
}
