import { useLocale } from '../../locales/locale'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { messageOf } from '../../lib/api/client'
import { staffApi } from '../../lib/api/staff'
import type { StaffTrainer } from '../../lib/api/types'
import { useYangonLabels } from '../../lib/yangon'
import { useResource } from '../../lib/useResource'
import { IconAction, LoadError, Modal, Notice, Status } from '../../lib/ui'
import { compressPhoto, validatePhoto } from './photo'

function TrainerPhoto({ src, name, preview = false }: { src?: string | null; name: string; preview?: boolean }) {
  const { t } = useLocale()
  const [failed, setFailed] = useState<string>()
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()
  return <span className={preview ? 'trainer-photo trainer-photo-preview' : 'trainer-photo'}>
    {src && src !== failed
      ? <img src={src} alt={preview ? t('Trainer photo preview') : ''} loading={preview ? 'eager' : 'lazy'} onError={() => setFailed(src)} />
      : <span aria-hidden="true">{initials || '—'}</span>}
  </span>
}

function TrainerEditor({ trainer, onClose, onSaved }: {
  trainer: StaffTrainer | null; onClose: () => void; onSaved: (trainer: StaffTrainer) => void
}) {
  const { t } = useLocale()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [photoUrl, setPhotoUrl] = useState(trainer?.photo_url ?? '')
  const [selection, setSelection] = useState<{ file: File; url: string }>()
  const fileInput = useRef<HTMLInputElement>(null)
  const previewUrl = selection?.url ?? (/^https?:\/\//i.test(photoUrl) && URL.canParse(photoUrl) ? photoUrl : null)

  useEffect(() => {
    const url = selection?.url
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [selection])

  function clearSelection() {
    setSelection(undefined)
    if (fileInput.current) fileInput.current.value = ''
  }

  function pickPhoto(file?: File) {
    if (!file) {
      clearSelection()
      return
    }
    setError('')
    try {
      validatePhoto(file)
      setSelection({ file, url: URL.createObjectURL(file) })
    } catch (failure) {
      clearSelection()
      setError(messageOf(failure))
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const uploaded = selection ? await staffApi.uploadPhoto(await compressPhoto(selection.file)) : photoUrl
      if (selection) {
        setPhotoUrl(uploaded)
        clearSelection()
      }
      const updated = await staffApi.saveTrainer({
        name: String(fields.get('name')),
        specialties: String(fields.get('specialties')).split(',').map((specialty) => specialty.trim()).filter(Boolean),
        bio: String(fields.get('bio')),
        photo_url: uploaded || null,
        active: fields.get('active') === 'on',
        default_capacity: Number(fields.get('default_capacity')),
      }, trainer?.id)
      onSaved(updated)
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }
  return <Modal title={trainer ? t('Edit {name}', { name: trainer.name }) : t('Add trainer')} onClose={onClose} busy={busy}>
    <form className="form-grid" onSubmit={save}>
      <label>{t('Full name')} <input name="name" defaultValue={trainer?.name} maxLength={100} required autoFocus /></label>
      <label>{t('Specialties')} <input name="specialties" defaultValue={trainer?.specialties.join(', ')} placeholder={t('Separate each specialty with a comma')} maxLength={780} /></label>
      <label>{t('Public bio')} <textarea name="bio" defaultValue={trainer?.bio} rows={4} maxLength={2400} /></label>
      <div className="photo-field">
        <TrainerPhoto src={previewUrl} name={trainer?.name ?? ''} preview />
        <div className="trainer-photo-input">
          <label>{t('Upload approved photo')} <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => pickPhoto(event.target.files?.[0])} /></label>
          {selection && <button className="text-link mt-2" type="button" disabled={busy} onClick={clearSelection}>{t('Clear selected photo')}</button>}
        </div>
      </div>
      <label>{t('Or use an approved photo URL')} <input name="photo_url" type="url" value={photoUrl} disabled={busy || !!selection} onChange={(event) => setPhotoUrl(event.target.value)} placeholder="https://" maxLength={2048} /></label>
      <label>{t('Default spots per time slot')}
        <input name="default_capacity" type="number" inputMode="numeric" min="1" max="32767" step="1" defaultValue={trainer?.default_capacity ?? 1} required />
        <span className="muted text-sm">{t('Set this to 1 for private sessions. Staff can override it when scheduling a slot.')}</span>
      </label>
      <label className="checkbox"><input name="active" type="checkbox" defaultChecked={trainer?.active} /> {t('Publish profile and allow new bookings')}</label>
      {error && <Notice error>{error}</Notice>}
      <div className="actions"><button className="button primary" type="submit" disabled={busy}>{busy ? t('Saving…') : t('Save trainer')}</button></div>
    </form>
  </Modal>
}

export function Trainers({ canDelete }: { canDelete: boolean }) {
  const { t } = useLocale()
  const { number } = useYangonLabels()
  const source = useResource(staffApi.trainers)
  const [editing, setEditing] = useState<StaffTrainer | null>()
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState<StaffTrainer>()
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  async function deleteTrainer() {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await staffApi.deleteTrainer(deleting.id)
      setMessage(t('{name} was deleted.', { name: deleting.name }))
      setDeleting(undefined)
      source.reload()
    } catch (failure) {
      setDeleteError(messageOf(failure))
    } finally {
      setDeleteBusy(false)
    }
  }

  return <>
    <div className="page-heading"><div><h1>{t('Trainers')}</h1><p>{t('Manage trainer profiles and public visibility.')}</p></div>
      <button className="button primary" onClick={() => { setMessage(''); setEditing(null) }}><Plus size={16} /> {t('Add trainer')}</button>
    </div>
    {message && <Notice>{message}</Notice>}
    {source.loading && <Notice>{t('Loading trainers…')}</Notice>}
    {source.error && <LoadError error={source.error} retry={source.reload} />}
    {source.data?.length === 0 && <Notice>{t('No trainer profiles yet. Add one to start setting up the schedule.')}</Notice>}
    {!!source.data?.length && <div className="table-wrap"><table>
      <thead><tr><th>{t('Trainer')}</th><th>{t('Specialties')}</th><th>{t('Default spots')}</th><th>{t('Status')}</th><th><span className="sr-only">{t('Actions')}</span></th></tr></thead>
      <tbody>{source.data.map((trainer) => <tr key={trainer.id}>
        <th scope="row"><div className="trainer-name"><TrainerPhoto src={trainer.photo_url} name={trainer.name} /><span>{trainer.name}</span></div></th>
        <td data-label={t('Specialties')}>{trainer.specialties.join(', ') || '—'}</td>
        <td data-label={t('Default spots')}>{number(trainer.default_capacity)}</td>
        <td data-label={t('Status')}><Status>{trainer.active ? 'Active' : 'Inactive'}</Status></td>
        <td><div className="row-actions">
          <IconAction icon={Pencil} label={t('Edit {name}', { name: trainer.name })} onClick={() => { setMessage(''); setEditing(trainer) }} />
          {canDelete && <IconAction icon={Trash2} label={t('Delete trainer {name}', { name: trainer.name })} onClick={() => {
            setMessage('')
            setDeleteError('')
            setDeleting(trainer)
          }} />}
        </div></td>
      </tr>)}</tbody>
    </table></div>}
    {editing !== undefined && <TrainerEditor trainer={editing} onClose={() => setEditing(undefined)} onSaved={(trainer) => {
      setEditing(undefined)
      setMessage(t('{name} was saved.', { name: trainer.name }))
      source.reload()
    }} />}
    {deleting && <Modal title={t('Delete trainer?')} busy={deleteBusy} onClose={() => setDeleting(undefined)}>
      <div className="form-grid">
        <strong>{deleting.name}</strong>
        <p>{t('The trainer will be removed from the directory and schedule. Past bookings will keep the trainer’s name.')}</p>
        {deleteError && <Notice error>{deleteError}</Notice>}
      </div>
      <div className="actions">
        <button type="button" className="button" autoFocus disabled={deleteBusy} onClick={() => setDeleting(undefined)}>{t('Keep trainer')}</button>
        <button type="button" className="button primary" disabled={deleteBusy} onClick={() => void deleteTrainer()}>{t(deleteBusy ? 'Deleting…' : 'Delete trainer')}</button>
      </div>
    </Modal>}
  </>
}
