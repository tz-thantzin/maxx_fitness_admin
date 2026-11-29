import { useLocale } from '../../locales/locale'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { ClipboardCopy, Plus } from 'lucide-react'
import { ApiError, messageOf } from '../../lib/api/client'
import { staffApi } from '../../lib/api/staff'
import type { MemberRecord } from '../../lib/api/types'
import { LoadError, Modal, Notice, Status } from '../../lib/ui'
import { useResource } from '../../lib/useResource'
import { today, useYangonLabels } from '../../lib/yangon'

function MemberEditor({ member, onClose, onSaved, refresh }: {
  member: MemberRecord | null; onClose: () => void; onSaved: (member: MemberRecord) => void; refresh: () => void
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
      setError(t('Enter an email address or phone number to receive activation and reset codes.'))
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
      <p className="muted">{t('Enter at least one contact for account codes.')}</p>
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

export function Members() {
  const { t } = useLocale()
  const { dayLabel, number } = useYangonLabels()
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const load = useCallback(() => staffApi.members(filter, page), [filter, page])
  const source = useResource(load)
  const [editing, setEditing] = useState<MemberRecord | null>()
  const [enrolled, setEnrolled] = useState<MemberRecord>()
  const [message, setMessage] = useState('')

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setFilter(String(data.get('member_id')).trim().toUpperCase())
    setPage(1)
  }

  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(id)
      setMessage(t('Copied {id}.', { id }))
    } catch {
      setMessage(t('Copy this Member ID to share with the member. {id}', { id }))
    }
  }

  return <>
    <div className="page-heading"><div><h1>{t('Members')}</h1><p>{t('Issue Member IDs and manage PT eligibility.')}</p></div>
      <button className="button primary" onClick={() => { setMessage(''); setEnrolled(undefined); setEditing(null) }}><Plus size={17} /> {t('Enroll member')}</button>
    </div>
    <form className="filters member-search" onSubmit={search}>
      <label>{t('Member ID')} <input name="member_id" placeholder="MAXX-000123" autoCapitalize="characters" maxLength={24} /></label>
      <button className="button" type="submit">{t('Search members')}</button>
    </form>
    {enrolled && <aside className="notice">
      <strong>{enrolled.name} · {enrolled.member_id}</strong>
      <p>{t('Pending activation. Share this Member ID so the member can set their password.')}</p>
      <button className="text-link" onClick={() => copy(enrolled.member_id)}><ClipboardCopy size={16} /> {t('Copy Member ID')}</button>
    </aside>}
    {message && <Notice>{message}</Notice>}
    {source.loading && <Notice>{t('Loading members…')}</Notice>}
    {source.error && <LoadError error={source.error} retry={source.reload} />}
    {source.data?.members.length === 0 && <Notice>{filter ? t('No member matches this ID.') : t('No members have been enrolled yet.')}</Notice>}
    {!!source.data?.members.length && <div className="table-wrap"><table>
      <thead><tr><th>{t('Member')}</th><th>{t('Account')}</th><th>{t('Membership')}</th><th>{t('Expires')}</th><th>{t('PT sessions')}</th><th><span className="sr-only">{t('Actions')}</span></th></tr></thead>
      <tbody>{source.data.members.map((member) => <tr key={member.id}>
        <th scope="row"><span>{member.name}</span><span className="member-id">{member.member_id}</span></th>
        <td data-label={t('Account')}><Status>{member.activated_at ? 'Activated' : 'Pending activation'}</Status></td>
        <td data-label={t('Membership')}><Status>{member.expires_on && member.expires_on < today() ? 'Expired' : member.membership_status}</Status></td>
        <td data-label={t('Expires')}>{member.expires_on ? dayLabel(member.expires_on) : '—'}</td>
        <td data-label={t('PT sessions')}>{member.pt_sessions_remaining === null ? t('No limit') : number(member.pt_sessions_remaining)}</td>
        <td><button className="text-link" aria-label={t('Edit {name}', { name: member.name })} onClick={() => { setMessage(''); setEditing(member) }}>{t('Edit')}</button></td>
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
    }} onSaved={(record) => {
      if (editing === null) {
        setEnrolled(record)
        setFilter('')
        setPage(1)
      } else {
        setMessage(t('{id} was saved.', { id: record.member_id }))
      }
      setEditing(undefined)
      source.reload()
    }} />}
  </>
}
