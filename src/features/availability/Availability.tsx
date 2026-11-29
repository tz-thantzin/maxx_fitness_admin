import { useLocale } from '../../locales/locale'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { messageOf } from '../../lib/api/client'
import { staffApi } from '../../lib/api/staff'
import type { StaffSlot } from '../../lib/api/types'
import { useResource } from '../../lib/useResource'
import { today, timeLabel, useYangonLabels } from '../../lib/yangon'
import { LoadError, Modal, Notice, Status } from '../../lib/ui'

function SlotEditor({ trainer, date, slot, duration, defaultCapacity, onClose, onSave }: {
  trainer: string; date: string; slot: StaffSlot | null; duration?: number; defaultCapacity: number; onClose: () => void; onSave: (date: string) => void
}) {
  const { t } = useLocale()
  const { number } = useYangonLabels()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const nextDate = slot?.reserved ? today(new Date(slot.starts_at)) : String(fields.get('date'))
    setBusy(true)
    setError('')
    try {
      await staffApi.saveSlot({
        trainer_id: trainer,
        date: nextDate,
        time: slot?.reserved ? timeLabel(slot.starts_at) : String(fields.get('time')),
        blocked: fields.get('blocked') === 'on',
        capacity: Number(fields.get('capacity')),
      }, slot?.id)
      onSave(nextDate)
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return <Modal title={slot ? t('Edit time slot') : t('Add time slot')} onClose={onClose} busy={busy}>
    <form className="form-grid" onSubmit={save}>
      {slot?.reserved && <Notice>{t('This slot has confirmed bookings. You can change its capacity or block new bookings.')}</Notice>}
      <label>{t('Date')} <input name="date" type="date" defaultValue={slot ? today(new Date(slot.starts_at)) : date} disabled={slot?.reserved} required /></label>
      <label>{t('Starts at (Yangon time)')} <input name="time" type="time" defaultValue={slot ? timeLabel(slot.starts_at) : ''} disabled={slot?.reserved} required autoFocus={!slot?.reserved} /></label>
      {duration && <p className="muted">{t('New sessions last {minutes} minutes.', { minutes: number(duration) })}</p>}
      <label>{t('Spots in this time slot')}
        <input name="capacity" type="number" inputMode="numeric" min={Math.max(slot?.reserved_count ?? 0, 1)} max="32767" step="1" defaultValue={slot?.capacity ?? defaultCapacity} required />
      </label>
      <label className="checkbox"><input name="blocked" type="checkbox" defaultChecked={slot?.blocked} /> {t('Block new bookings for this slot')}</label>
      {error && <Notice error>{error}</Notice>}
      <div className="actions"><button className="button primary" type="submit" disabled={busy}>{busy ? t('Saving…') : t('Save slot')}</button></div>
    </form>
  </Modal>
}

export function Availability() {
  const { t } = useLocale()
  const { timeLabel, number } = useYangonLabels()
  const [params, setParams] = useSearchParams()
  const trainers = useResource(staffApi.trainers)
  const trainer = params.get('trainer_id') || trainers.data?.find((item) => item.active)?.id || trainers.data?.[0]?.id || ''
  const date = params.get('date') || today()
  const load = useCallback(() => trainer ? staffApi.availability(date, trainer) : undefined, [date, trainer])
  const source = useResource(load)
  const [editing, setEditing] = useState<StaffSlot | null>()
  const [message, setMessage] = useState('')
  const profile = trainers.data?.find((item) => item.id === trainer)
  function filter(newDate: string, newTrainer: string) {
    setParams({ date: newDate, trainer_id: newTrainer })
  }

  return <>
    <div className="page-heading"><div><h1>{t('Availability')}</h1><p>{t('Manage the schedule in Yangon time (UTC+06:30).')}</p></div>
      <button className="button primary" onClick={() => { setMessage(''); setEditing(null) }} disabled={!profile || !source.data}><Plus size={16} /> {t('Add time slot')}</button>
    </div>
    {trainers.loading && <Notice>{t('Loading trainers…')}</Notice>}
    {trainers.error && <LoadError error={trainers.error} retry={trainers.reload} />}
    {trainers.data?.length === 0 && <Notice>{t('Add a trainer before scheduling time slots.')} <Link className="text-link" to="/trainers">{t('Manage trainers')}</Link></Notice>}
    {!!trainers.data?.length && <div className="filters">
      <label>{t('Trainer')} <select value={trainer} onChange={(event) => filter(date, event.target.value)}>
        {!profile && <option value={trainer}>{t('Select a trainer')}</option>}
        {trainers.data.map((item) => <option value={item.id} key={item.id}>{item.name}{item.active ? '' : t(' (inactive)')}</option>)}
      </select></label>
      <label>{t('Date')} <input type="date" value={date} onChange={(event) => { if (event.target.value) filter(event.target.value, trainer) }} /></label>
    </div>}
    {profile?.active === false && <Notice>{t('{name} is inactive. Existing bookings are still on the schedule.', { name: profile.name })}</Notice>}
    {message && <Notice>{message}</Notice>}
    {profile && source.loading && <Notice>{t('Loading time slots…')}</Notice>}
    {profile && source.error && <LoadError error={source.error} retry={source.reload} />}
    {source.data?.slots.length === 0 && <Notice>{t('No time slots for this trainer on this date.')}</Notice>}
    {!!source.data?.slots.length && <div className="table-wrap"><table>
      <thead><tr><th>{t('Time')}</th><th>{t('Bookings')}</th><th>{t('Status')}</th><th><span className="sr-only">{t('Actions')}</span></th></tr></thead>
      <tbody>{source.data.slots.map((slot) => <tr key={slot.id}>
        <th scope="row">{timeLabel(slot.starts_at)}–{timeLabel(slot.ends_at)}</th>
        <td data-label={t('Bookings')}>{number(slot.reserved_count)} / {number(slot.capacity)}</td>
        <td data-label={t('Status')}><div className="flex flex-wrap gap-2">
          <Status>{slot.blocked ? 'Blocked' : Date.parse(slot.starts_at) <= Date.now() ? 'Past' : slot.reserved_count >= slot.capacity ? 'Full' : 'Open'}</Status>
        </div></td>
        <td><button className="text-link" aria-label={t('Edit slot at {time}', { time: timeLabel(slot.starts_at) })} onClick={() => { setMessage(''); setEditing(slot) }}>{t('Edit')}</button></td>
      </tr>)}</tbody>
    </table></div>}
    {editing !== undefined && <SlotEditor trainer={trainer} date={date} slot={editing} duration={source.data?.settings.duration_minutes} defaultCapacity={profile?.default_capacity ?? 1}
      onClose={() => setEditing(undefined)} onSave={(savedDate) => {
        setEditing(undefined)
        setMessage(t('Time slot saved.'))
        filter(savedDate, trainer)
        source.reload()
      }} />}
  </>
}
