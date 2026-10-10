'use client'
// openGym's SwipeRow (frontend/src/components/SwipeRow.jsx): a row you swipe toward the start
// of the line to delete and toward the end to copy. Two panes sit behind the row, each growing
// with the swipe and holding a real button; at rest they are zero wide and inert.
import type { ReactNode } from 'react'
import { useSwipeRow } from '@/lib/client/swipeRow'
import Icon from './Icon'

export function SwipeRow({ children, onDelete, onCopy, deleteLabel, copyLabel, closeKey, className }: { children: ReactNode; onDelete: () => void; onCopy?: () => void; deleteLabel: string; copyLabel?: string; closeKey?: unknown; className?: string }) {
  const canCopy = typeof onCopy === 'function'
  const { outerRef, frontRef, delRef, cpRef, openSide, pressDelete, pressCopy, handlers } = useSwipeRow({ canCopy, onCommit: (kind) => (kind === 'delete' ? onDelete() : onCopy?.()), closeKey })
  const shut = (side: 'delete' | 'copy') => openSide !== side
  return (
    <div ref={outerRef} className={'swrow' + (className ? ' ' + className : '')} onPointerDown={handlers.onPointerDown} onPointerMove={handlers.onPointerMove} onPointerUp={handlers.onPointerUp} onPointerCancel={handlers.onPointerCancel}>
      {canCopy && (
        <div ref={cpRef} className="swpane cp" aria-hidden={shut('copy') || undefined} inert={shut('copy') || undefined}>
          <button type="button" tabIndex={shut('copy') ? -1 : 0} onClick={pressCopy}>
            <span className="lab"><Icon name="copy" /><b>{copyLabel}</b></span>
          </button>
        </div>
      )}
      <div ref={delRef} className="swpane del" aria-hidden={shut('delete') || undefined} inert={shut('delete') || undefined}>
        <button type="button" tabIndex={shut('delete') ? -1 : 0} onClick={pressDelete}>
          <span className="lab"><Icon name="trash" /><b>{deleteLabel}</b></span>
        </button>
      </div>
      <div ref={frontRef} className="swfront">{children}</div>
    </div>
  )
}
