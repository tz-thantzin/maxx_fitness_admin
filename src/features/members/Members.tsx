import { useLocale } from '../../locales/locale'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-react'
import { ApiError, messageOf } from '../../lib/api/client'
import { staffApi } from '../../lib/api/staff'
import type { MemberCredentials, MemberRecord, MemberSaveResult } from '../../lib/api/types'
import { IconAction, LoadError, Modal, Notice, SignInDetailsDialog, Status } from '../../lib/ui'
import { useResource } from '../../lib/useResource'
import { today, useYangonLabels } from '../../lib/yangon'

function MemberEditor({ member, onClose, onSaved, refresh }: {
  member: MemberRecord | null; onClose: () => void; onSaved: (result: MemberSaveResult) => void; refresh: () => void
}) {
  const { t } = useLocale()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const email = String(fields.get('email')).trim()
    const phone = String(fields.get('phone')).trim()
    if (!email && !phone) {
      setError(t('Enter at least one email address or phone number.'))
      return
    }
    setBusy(true)
    setError('')
    const remaining = String(fields.get('pt_sessions_remaining'))
    try {
      const record = await staffApi.saveMember({
        name: String(fields.get('name')),
        email: email || null,
        phone: phone || null,
        membership_status: String(fields.get('membership_status')) as MemberRecord['membership_status'],
        expires_on: String(fields.get('expires_on')) || null,
        pt_sessions_remaining: remaining === '' ? null : Number(remaining),
        version: member?.version,
      }, member?.id)
      onSaved(record)
    } catch (failure) {
      setError(messageOf(failure))
      setStale(failure instanceof ApiError && failure.code === 'MEMBER_CHANGED')
    } finally {
      setBusy(false)
    }
  }
  return <Modal title={member ? t('Edit {name}', { name: member.member_id }) : t('Enroll member')} busy={busy} onClose={onClose}>
    <form className="form-grid" onSubmit={save}>
      <label>{t('Full name')} <input name="name" autoFocus maxLength={100} defaultValue={member?.name} required /></label>
      <div className="form-pair">
        <label>{t('Email')} <input name="email" type="email" maxLength={254} defaultValue={member?.email ?? ''} /></label>
        <label>{t('Phone')} <input name="phone" type="tel" maxLength={35} defaultValue={member?.phone ?? ''} placeholder={t('09 or +95')} /></label>
      </div>

      <div className="form-pair">
        <label>{t('Membership status')} <select name="membership_status" defaultValue={member?.membership_status ?? 'active'}>
          <option value="active">{t('Active')}</option><option value="inactive">{t('Inactive')}</option><option value="suspended">{t('Suspended')}</option>
        </select></label>
        <label>{t('Expires on')} <input name="expires_on" type="date" defaultValue={member?.expires_on ?? ''} /></label>
      </div>
      <label>{t('Remaining PT sessions')} <input name="pt_sessions_remaining" type="number" min="0" max="2147483646" step="1" inputMode="numeric"
        defaultValue={member?.pt_sessions_remaining ?? ''} placeholder={t('Leave empty if the membership has no PT limit')} /></label>
      {error && <Notice error>{error} {stale && <button type="button" className="text-link" onClick={refresh}>{t('Refresh members')}</button>}</Notice>}
      <div className="actions"><button className="button primary" type="submit" disabled={busy || stale}>
        {busy ? t('Saving…') : member ? t('Save changes') : t('Enroll member')}
      </button></div>
    </form>
  </Modal>
}

export function Members({ canDelete }: { canDelete: boolean }) {
  const { t } = useLocale()
  const { dayLabel, number } = useYangonLabels()
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const load = useCallback(() => staffApi.members(filter, page), [filter, page])
  const source = useResource(load)
  const [editing, setEditing] = useState<MemberRecord | null>()
  const [credentials, setCredentials] = useState<MemberCredentials>()
  const [resetting, setResetting] = useState<MemberRecord>()
  const [resetError, setResetError] = useState('')
  const [resetBusy, setResetBusy] = useState(false)
  const [deleting, setDeleting] = useState<MemberRecord>()
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [message, setMessage] = useState('')

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setFilter(String(data.get('member_id')).trim().toUpperCase())
    setPage(1)
  }

  async function resetPassword() {
    if (!resetting || resetBusy) return
    setResetBusy(true)
    setResetError('')
    try {
      const result = await staffApi.resetMemberPassword(resetting.id)
      setResetting(undefined)
      setCredentials(result)
      source.reload()
    } catch (failure) {
      setResetError(messageOf(failure))
    } finally {
      setResetBusy(false)
    }
  }

  async function deleteMember() {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await staffApi.deleteMember(deleting.id)
      setMessage(t('{id} was deleted.', { id: deleting.member_id }))
      setDeleting(undefined)
      if (!filter && source.data?.members.length === 1 && page > 1) setPage(page - 1)
      source.reload()
    } catch (failure) {
      setDeleteError(messageOf(failure))
    } finally {
      setDeleteBusy(false)
    }
  }

  return <>
    <div className="page-heading"><div><h1>{t('Members')}</h1><p>{t('Issue Member IDs and manage PT eligibility.')}</p></div>
      <button className="button primary" onClick={() => { setMessage(''); setCredentials(undefined); setEditing(null) }}><Plus size={17} /> {t('Enroll member')}</button>
    </div>
    <form className="filters member-search" onSubmit={search}>
      <label>{t('Member ID')} <input name="member_id" placeholder="MAXX-000123" autoCapitalize="characters" maxLength={24} /></label>
      <button className="button" type="submit">{t('Search members')}</button>
    </form>
    {message && <Notice>{message}</Notice>}
    {source.loading && <Notice>{t('Loading members…')}</Notice>}
    {source.error && <LoadError error={source.error} retry={source.reload} />}
    {source.data?.members.length === 0 && <Notice>{filter ? t('No member matches this ID.') : t('No members have been enrolled yet.')}</Notice>}
    {!!source.data?.members.length && <div className="table-wrap"><table>
      <thead><tr><th>{t('Member')}</th><th>{t('Account')}</th><th>{t('Membership')}</th><th>{t('Expires')}</th><th>{t('PT sessions')}</th><th><span className="sr-only">{t('Actions')}</span></th></tr></thead>
      <tbody>{source.data.members.map((member) => <tr key={member.id}>
        <th scope="row"><span>{member.name}</span><span className="member-id">{member.member_id}</span></th>
        <td data-label={t('Account')}><Status>{member.activated_at ? member.temporary_password_expires_at ? 'Password change required' : 'Activated' : 'Pending activation'}</Status></td>
        <td data-label={t('Membership')}><Status>{member.expires_on && member.expires_on < today() ? 'Expired' : member.membership_status}</Status></td>
        <td data-label={t('Expires')}>{member.expires_on ? dayLabel(member.expires_on) : '—'}</td>
        <td data-label={t('PT sessions')}>{member.pt_sessions_remaining === null ? t('No limit') : number(member.pt_sessions_remaining)}</td>
        <td><div className="row-actions">
          <IconAction icon={Pencil} label={t('Edit {name}', { name: member.name })} onClick={() => { setMessage(''); setEditing(member) }} />
          <IconAction icon={KeyRound} label={t('Reset password for {id}', { id: member.member_id })} onClick={() => {
            setMessage('')
            setResetting(member)
            setResetError('')
          }} />
          {canDelete && <IconAction icon={Trash2} label={t('Delete {id}', { id: member.member_id })} onClick={() => {
            setDeleting(member)
            setDeleteError('')
            setMessage('')
          }} />}
        </div></td>
      </tr>)}</tbody>
    </table></div>}
    {(page > 1 || source.data?.hasMore) && <nav className="pagination" aria-label={t('Member pages')}>
      <button className="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('Previous')}</button>
      <span>{t('Page {page}', { page: number(page) })}</span>
      <button className="button" disabled={!source.data?.hasMore} onClick={() => setPage(page + 1)}>{t('Next')}</button>
    </nav>}
    {editing !== undefined && <MemberEditor member={editing} onClose={() => setEditing(undefined)} refresh={() => {
      setEditing(undefined)
      source.reload()
    }} onSaved={({ member: record, temporary_password }) => {
      if (temporary_password) {
        setCredentials({ member_id: record.member_id, temporary_password })
        setFilter('')
        setPage(1)
      } else {
        setMessage(t('{id} was saved.', { id: record.member_id }))
      }
      setEditing(undefined)
      source.reload()
    }} />}
    {resetting && <Modal title={t('Reset password')} busy={resetBusy} onClose={() => setResetting(undefined)}>
      <div className="form-grid">
        <strong>{resetting.name} · {resetting.member_id}</strong>
        <p>{t('This signs the member out and issues a new temporary password.')}</p>
        {resetError && <Notice error>{resetError}</Notice>}
      </div>
      <div className="actions"><button type="button" className="button primary" disabled={resetBusy} onClick={() => void resetPassword()}>
        {resetBusy ? t('Saving…') : t('Reset password')}
      </button></div>
    </Modal>}
    {deleting && <Modal title={t('Delete member?')} busy={deleteBusy} onClose={() => setDeleting(undefined)}>
      <div className="form-grid">
        <strong>{deleting.name} · {deleting.member_id}</strong>
        <p>{t('This permanently deletes the member’s name, contact details, and membership record.')}</p>
        {deleteError && <Notice error>{deleteError}</Notice>}
      </div>
      <div className="actions">
        <button type="button" className="button" autoFocus disabled={deleteBusy} onClick={() => setDeleting(undefined)}>{t('Keep member')}</button>
        <button type="button" className="button primary" disabled={deleteBusy} onClick={() => void deleteMember()}>{t(deleteBusy ? 'Deleting…' : 'Delete member')}</button>
      </div>
    </Modal>}
    {credentials && <SignInDetailsDialog title={t('Member sign-in details')}
      description={t('Share these details privately. The member must choose a new password at sign-in.')}
      identityLabel={t('Member ID')} identity={credentials.member_id} passwordLabel={t('Temporary password')}
      password={credentials.temporary_password} onClose={() => setCredentials(undefined)} />}
  </>
}
