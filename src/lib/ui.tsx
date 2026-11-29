import { useLocale } from '../locales/locale'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  const { translateText } = useLocale()
  return <div className={`notice${error ? ' error' : ''}`} role={error ? 'alert' : 'status'}>{translateText(children)}</div>
}

export function LoadError({ error, retry }: { error: string; retry: () => void }) {
  const { t } = useLocale()
  return <Notice error>{error} <button className="text-link" onClick={retry}>{t('Try again')}</button></Notice>
}

export function Status({ children }: { children: string }) {
  const { translateText } = useLocale()
  const status = children.toLowerCase()
  const key = status.charAt(0).toUpperCase() + status.slice(1)
  return <span className="status" data-status={status}>{translateText(key)}</span>
}

export function Modal({ title, busy = false, onClose, children }: {
  title: string; busy?: boolean; onClose: () => void; children: ReactNode
}) {
  const { t } = useLocale()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
    <div className="modal-heading"><h2 id="modal-title">{title}</h2><button className="text-link" disabled={busy} onClick={onClose}>{t('Close')}</button></div>
    {children}
  </dialog>
}
