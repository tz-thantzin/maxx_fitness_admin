import { ClipboardCopy } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useLocale } from '../locales/locale'
import { useEffect, useRef, useState } from 'react'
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

export function SignInDetailsDialog({ title, description, identityLabel, identity, passwordLabel, password, onClose }: {
  title: string; description: string; identityLabel: string; identity: string
  passwordLabel: string; password: string; onClose: () => void
}) {
  const { t } = useLocale()
  const [copied, setCopied] = useState<boolean>()
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${identityLabel}: ${identity}\n${passwordLabel}: ${password}`)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return <Modal title={title} onClose={onClose}>
    <div className="form-grid">
      <p>{description}</p>
      <label>{identityLabel}<input readOnly value={identity} /></label>
      <label>{passwordLabel}<input readOnly value={password} autoComplete="off" /></label>
      {copied !== undefined && <Notice>{t(copied ? 'Credentials copied.' : 'Copy the sign-in details from the fields above.')}</Notice>}
    </div>
    <div className="actions"><button className="button primary" type="button" onClick={() => void copy()}>
      <ClipboardCopy size={16} aria-hidden="true" /> {t('Copy sign-in details')}
    </button></div>
  </Modal>
}

export function IconAction({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return <button type="button" className="icon-action" title={label} aria-label={label} onClick={onClick}>
    <Icon size={16} aria-hidden="true" />
  </button>
}
