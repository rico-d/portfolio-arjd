import { useEffect, useRef, type ReactNode } from 'react'

export default function Modal({ title, onClose, fallbackFocusId, children }: {
  title: string
  onClose: () => void
  fallbackFocusId?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = ref.current
    dialog?.querySelector<HTMLElement>('input, select, button')?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
      if (event.key !== 'Tab' || !dialog) return
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'))
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (previous?.isConnected) previous.focus()
      else if (fallbackFocusId) document.getElementById(fallbackFocusId)?.focus()
    }
  }, [onClose, fallbackFocusId])

  return (
    <div className="omorson__dialogBackdrop">
      <div ref={ref} className="omorson__dialog omorson__workDialog" role="dialog" aria-modal="true" aria-labelledby="omorson-work-dialog-title">
        <h2 id="omorson-work-dialog-title">{title}</h2>
        {children}
      </div>
    </div>
  )
}
