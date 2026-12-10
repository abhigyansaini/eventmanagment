import { useEffect } from 'react'

const MESSAGE = 'You have unsaved changes. Leave without saving?'

/** Asks before unsaved edits are lost, on tab close and on in-app links. */
export function useUnsavedWarning(dirty) {
  useEffect(() => {
    if (!dirty) return

    const onUnload = (e) => e.preventDefault()
    const onClick = (e) => {
      const link = e.target.closest('a[href]')
      if (!link || link.target === '_blank') return
      if (!window.confirm(MESSAGE)) {
        e.preventDefault()
        e.stopPropagation()
      }
    }

    window.addEventListener('beforeunload', onUnload)
    document.addEventListener('click', onClick, true) // capture: runs before React Router
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty])
}
