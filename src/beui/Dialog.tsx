import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Card } from './components/motion/card'

/** beUI surface in a native top-layer dialog for form focus and keyboard handling. */
export function Dialog({ labelledBy, describedBy, onDismiss, children }: {
  labelledBy: string; describedBy?: string; onDismiss: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    return () => { dialog.close() }
  }, [])

  return <dialog ref={ref} className="beui-dialog" aria-labelledby={labelledBy} aria-describedby={describedBy}
    onCancel={(event) => {
      event.preventDefault()
      onDismiss()
    }}>
    <Card className="beui-dialog-surface">{children}</Card>
  </dialog>
}
