import { useLocale } from '../../locales/locale'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { messageOf } from '../../lib/api/client'
import { staffApi } from '../../lib/api/staff'
import type { BulkSlotResult } from '../../lib/api/staff'
import type { StaffSlot } from '../../lib/api/types'
import { useResource } from '../../lib/useResource'
import { offsetDate, today, timeLabel, useYangonLabels } from '../../lib/yangon'
import { IconAction, LoadError, Modal, Notice, Status } from '../../lib/ui'
import { BulkSlotEditor } from './BulkSlotEditor'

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
  const trainer = params.get('trainer_id') || ''
  const date = params.get('date') || today()
  const load = useCallback(() => staffApi.availability(date, trainer || undefined), [date, trainer])
  const source = useResource(load)
  const [editing, setEditing] = useState<StaffSlot | null>()
  const [bulk, setBulk] = useState(false)
  const [bulkResult, setBulkResult] = useState<BulkSlotResult>()
  const [message, setMessage] = useState('')
  const profiles = new Map(trainers.data?.map((item) => [item.id, item]))
  const profile = profiles.get(trainer)
  const activeTrainers = trainers.data?.filter((item) => item.active) ?? []
  const editedProfile = editing ? profiles.get(editing.trainer_id) : profile
  const currentDate = today()
  function filter(newDate: string, newTrainer: string) {
    setParams({ date: newDate, ...(newTrainer ? { trainer_id: newTrainer } : {}) })
  }

  return <>
    <div className="page-heading"><div><h1>{t('Availability')}</h1><p>{t('Manage the schedule in Yangon time (UTC+06:30).')}</p></div>
      <div className="slot-page-actions">
        {profile && <button className="button" onClick={() => { setMessage(''); setBulkResult(undefined); setEditing(null) }} disabled={!source.data}><Plus size={16} /> {t('Add time slot')}</button>}
        <button className="button primary" onClick={() => { setMessage(''); setBulkResult(undefined); setBulk(true) }} disabled={!activeTrainers.length || !source.data}><Plus size={16} /> {t('Open time slots')}</button>
      </div>
    </div>
    {trainers.loading && <Notice>{t('Loading trainers…')}</Notice>}
    {trainers.error && <LoadError error={trainers.error} retry={trainers.reload} />}
    {trainers.data?.length === 0 && <Notice>{t('Add a trainer before scheduling time slots.')} <Link className="text-link" to="/trainers">{t('Manage trainers')}</Link></Notice>}
    {!!trainers.data?.length && <div className="filters">
      <label>{t('Trainer')} <select value={trainer} onChange={(event) => filter(date, event.target.value)}>
        <option value="">{t('All trainers')}</option>
        {trainer && !profile && <option value={trainer}>{t('Select a trainer')}</option>}
        {trainers.data.map((item) => <option value={item.id} key={item.id}>{item.name}{item.active ? '' : t(' (inactive)')}</option>)}
      </select></label>
      <div className="slot-date-filter">
        <label>{t('Date')} <input type="date" value={date} onChange={(event) => { if (event.target.value) filter(event.target.value, trainer) }} /></label>
        <div className="slot-page-actions">
          <button type="button" className="button" aria-label={t('Previous day')} onClick={() => filter(offsetDate(date, -1), trainer)}><ChevronLeft size={18} /></button>
          <button type="button" className="button" onClick={() => filter(currentDate, trainer)}>{t('Today')}</button>
          <button type="button" className="button" aria-label={t('Next day')} onClick={() => filter(offsetDate(date, 1), trainer)}><ChevronRight size={18} /></button>
        </div>
      </div>
    </div>}
    {profile?.active === false && <Notice>{t('{name} is inactive. Existing bookings are still on the schedule.', { name: profile.name })}</Notice>}
    {message && <Notice>{message}</Notice>}
    {bulkResult && <Notice>
      <p>{t('Opened {created} slots. Skipped {skipped} overlaps.', { created: number(bulkResult.created), skipped: number(bulkResult.skipped.length) })}</p>
      {!!bulkResult.skipped.length && <details className="slot-overlaps"><summary>{t('View overlapping times')}</summary>
        <ul>{bulkResult.skipped.map((slot) => <li key={slot.trainer_id + slot.time}>{profiles.get(slot.trainer_id)?.name} · {timeLabel(date + 'T' + slot.time + ':00+06:30')}</li>)}</ul>
      </details>}
    </Notice>}
    {source.loading && <Notice>{t('Loading time slots…')}</Notice>}
    {source.error && <LoadError error={source.error} retry={source.reload} />}
    {source.data?.slots.length === 0 && <Notice>{t(trainer ? 'No time slots for this trainer on this date.' : 'No time slots on this date.')}</Notice>}
    {!!source.data?.slots.length && <div className="table-wrap"><table>
      <thead><tr><th>{t('Time')}</th>{!trainer && <th>{t('Trainer')}</th>}<th>{t('Bookings')}</th><th>{t('Status')}</th><th><span className="sr-only">{t('Actions')}</span></th></tr></thead>
      <tbody>{source.data.slots.map((slot) => <tr key={slot.id}>
        <th scope="row">{timeLabel(slot.starts_at)}–{timeLabel(slot.ends_at)}</th>
        {!trainer && <td data-label={t('Trainer')}>{profiles.get(slot.trainer_id)?.name}</td>}
        <td data-label={t('Bookings')}>{number(slot.reserved_count)} / {number(slot.capacity)}</td>
        <td data-label={t('Status')}><div className="flex flex-wrap gap-2">
          <Status>{slot.blocked ? 'Blocked' : Date.parse(slot.starts_at) <= Date.now() ? 'Past' : slot.reserved_count >= slot.capacity ? 'Full' : 'Open'}</Status>
        </div></td>
        <td><IconAction icon={Pencil} label={t('Edit slot at {time}', { time: timeLabel(slot.starts_at) })} onClick={() => { setMessage(''); setBulkResult(undefined); setEditing(slot) }} /></td>
      </tr>)}</tbody>
    </table></div>}
    {editing !== undefined && editedProfile && <SlotEditor trainer={editedProfile.id} date={date} slot={editing} duration={source.data?.settings.duration_minutes} defaultCapacity={editedProfile.default_capacity}
      onClose={() => setEditing(undefined)} onSave={(savedDate) => {
        setEditing(undefined)
        setMessage(t('Time slot saved.'))
        filter(savedDate, trainer)
        source.reload()
      }} />}
    {bulk && source.data && <BulkSlotEditor date={date} trainer={profile?.active ? profile.id : ''} trainers={activeTrainers} duration={source.data.settings.duration_minutes}
      onClose={() => setBulk(false)} onSave={(savedDate, result) => {
        setBulk(false)
        setBulkResult(result)
        filter(savedDate, '')
        source.reload()
      }} />}
  </>
}
