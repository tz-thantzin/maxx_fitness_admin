import { useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound, Plus, Trash2 } from 'lucide-react'
import { messageOf } from '../../lib/api/client'
import { staffApi } from '../../lib/api/staff'
import type { StaffAccount, StaffRole } from '../../lib/api/types'
import { useResource } from '../../lib/useResource'
import { IconAction, LoadError, Modal, Notice, SignInDetailsDialog, Status } from '../../lib/ui'
import { useLocale } from '../../locales/locale'

type CreatedAccount = { account: StaffAccount; initial_password: string }

export function Accounts({ role, viewerId }: { role: StaffRole; viewerId: string }) {
  const { t } = useLocale()
  const source = useResource(staffApi.accounts)
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<CreatedAccount>()

  const [deleting, setDeleting] = useState<StaffAccount>()
  const [resetting, setResetting] = useState<StaffAccount>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function removeAccount() {
    if (!deleting || busy) return
    setBusy(true)
    setError('')
    try {
      await staffApi.deleteAccount(deleting.id)
      setMessage(t('{username} was deleted.', { username: deleting.username }))
      setDeleting(undefined)
      source.reload()
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  async function resetPassword() {
    if (!resetting || busy) return
    setBusy(true)
    setError('')
    try {
      setCreated(await staffApi.resetAccountPassword(resetting.id))
      setResetting(undefined)
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="page-heading">
      <div><h1>{t('Staff accounts')}</h1><p>{t('Manage access to the MAXX Fitness staff console.')}</p></div>
      <button className="button primary" onClick={() => setCreating(true)}><Plus size={17} aria-hidden="true" /> {t('Create account')}</button>
    </div>
    {message && <Notice>{message}</Notice>}
    {source.loading && <Notice>{t('Loading staff accounts…')}</Notice>}
    {source.error && <LoadError error={source.error} retry={source.reload} />}
    {!!source.data?.length && <div className="table-wrap"><table>
      <thead><tr><th>{t('Username')}</th><th>{t('Role')}</th>{role === 'owner' && <th><span className="sr-only">{t('Actions')}</span></th>}</tr></thead>
      <tbody>{source.data.map((account) => <tr key={account.id}>
        <th scope="row">{account.username}</th>
        <td data-label={t('Role')}><Status>{account.role}</Status></td>
        {role === 'owner' && <td>{account.id !== viewerId && <div className="row-actions">
          <IconAction icon={KeyRound} label={t('Reset staff password for {username}', { username: account.username })}
            onClick={() => { setResetting(account); setError(''); setMessage('') }} />
          <IconAction icon={Trash2} label={t('Delete staff account {username}', { username: account.username })}
            onClick={() => { setDeleting(account); setError(''); setMessage('') }} />
        </div>}</td>}
      </tr>)}</tbody>
    </table></div>}
    {creating && <AccountEditor role={role} onClose={() => setCreating(false)} onCreated={(value) => {
      setCreating(false)
      setCreated(value)
      source.reload()
    }} />}
    {deleting && <Modal title={t('Delete staff account?')} busy={busy} onClose={() => setDeleting(undefined)}>
      <div className="form-grid">
        <strong>{deleting.username}</strong>
        <p>{t('This removes staff console access and signs the account out.')}</p>
        {error && <Notice error>{error}</Notice>}
      </div>
      <div className="actions">
        <button type="button" className="button" autoFocus disabled={busy} onClick={() => setDeleting(undefined)}>{t('Keep account')}</button>
        <button type="button" className="button primary" disabled={busy} onClick={() => void removeAccount()}>{t(busy ? 'Deleting…' : 'Delete staff account')}</button>
      </div>
    </Modal>}
    {resetting && <Modal title={t('Reset staff password?')} busy={busy} onClose={() => setResetting(undefined)}>
      <div className="form-grid">
        <strong>{resetting.username}</strong>
        <p>{t('This signs the staff account out and issues a new password.')}</p>
        {error && <Notice error>{error}</Notice>}
      </div>
      <div className="actions"><button type="button" className="button primary" disabled={busy} onClick={() => void resetPassword()}>
        {t(busy ? 'Saving…' : 'Reset password')}
      </button></div>
    </Modal>}
    {created && <SignInDetailsDialog title={t('Staff sign-in details')}
      description={t('Share this initial password privately. The staff member can change it in My account.')}
      identityLabel={t('Username')} identity={created.account.username} passwordLabel={t('Initial password')}
      password={created.initial_password} onClose={() => setCreated(undefined)} />}
  </>
}

function AccountEditor({ role, onClose, onCreated }: { role: StaffRole; onClose: () => void; onCreated: (created: CreatedAccount) => void }) {
  const { t } = useLocale()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      onCreated(await staffApi.createAccount(String(fields.get('username')), String(fields.get('role')) as StaffRole))
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return <Modal title={t('Create staff account')} onClose={onClose} busy={busy}>
    <form className="form-grid" onSubmit={save}>
      <label>{t('Username')}<input autoFocus name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={32} required /></label>
      <label>{t('Role')}<select name="role" defaultValue="staff">
        <option value="staff">{t('Staff')}</option>
        <option value="manager">{t('Manager')}</option>
        {role === 'owner' && <><option value="admin">{t('Admin')}</option><option value="owner">{t('Owner')}</option></>}
      </select></label>
      {error && <Notice error>{error}</Notice>}
      <div className="actions"><button className="button primary" type="submit" disabled={busy}>{t(busy ? 'Saving…' : 'Create account')}</button></div>
    </form>
  </Modal>
}
