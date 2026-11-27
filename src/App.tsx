import { useEffect, useState } from 'react'
import { unlockAudioOnFirstGesture } from './audio/piano'
import { warmUpEngine } from './score/engineClient'
import { LibraryScreen } from './ui/LibraryScreen'
import { PracticeScreen } from './ui/PracticeScreen'
import { UpdatePrompt } from './ui/UpdatePrompt'

export default function App() {
  const [openId, setOpenId] = useState<string | null>(null)
  useEffect(() => {
    unlockAudioOnFirstGesture()
    warmUpEngine()
  }, [])
  return (
    <>
      {openId ? (
        <PracticeScreen key={openId} scoreId={openId} onBack={() => setOpenId(null)} />
      ) : (
        <LibraryScreen onOpen={setOpenId} />
      )}
      <UpdatePrompt />
    </>
  )
}
