import { useState } from 'react'
import type { FormEvent } from 'react'
import { messageOf } from '../../lib/api/client'
import { staffApi } from '../../lib/api/staff'
import type { User } from '../../lib/api/types'
import { Notice, Status } from '../../lib/ui'
import { useLocale } from '../../locales/locale'

export function MyAccount({ user, onChanged }: { user: User; onChanged: () => void }) {
  const { t } = useLocale()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const fields = new FormData(event.currentTarget)
    const password = String(fields.get('password'))
    if (password !== fields.get('confirmation')) {
      setError(t('The passwords do not match.'))
      return
    }
    setBusy(true)
    try {
      await staffApi.changePassword(String(fields.get('current_password')), password)
      onChanged()
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="page-heading"><div><h1>{t('My account')}</h1><p>{user.username}</p></div><Status>{user.role}</Status></div>
    <section className="account-form" aria-labelledby="change-password">
      <h2 id="change-password">{t('Change password')}</h2>
      <p className="muted">{t('You’ll sign in again with your new password after saving.')}</p>
      <form className="form-grid" onSubmit={save}>
        <label>{t('Current password')}<input name="current_password" type="password" autoComplete="current-password" maxLength={128} required /></label>
        <label>{t('New password')}<input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /></label>
        <label>{t('Confirm new password')}<input name="confirmation" type="password" autoComplete="new-password" minLength={10} maxLength={128} required /></label>
        {error && <Notice error>{error}</Notice>}
        <div className="actions"><button className="button primary" type="submit" disabled={busy}>{t(busy ? 'Saving…' : 'Change password')}</button></div>
      </form>
    </section>
  </>
}
