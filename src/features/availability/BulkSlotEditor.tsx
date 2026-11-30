import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { messageOf } from '../../lib/api/client'
import { staffApi } from '../../lib/api/staff'
import type { BulkSlotResult } from '../../lib/api/staff'
import type { StaffTrainer } from '../../lib/api/types'
import { useLocale } from '../../locales/locale'
import { today, useYangonLabels } from '../../lib/yangon'
import { Modal, Notice } from '../../lib/ui'

interface Props {
  date: string
  trainer: string
  trainers: StaffTrainer[]
  duration: number
  onClose: () => void
  onSave: (date: string, result: BulkSlotResult) => void
}

export function BulkSlotEditor({ date, trainer, trainers, duration, onClose, onSave }: Props) {
  const { t } = useLocale()
  const { number, timeLabel: formatTime } = useYangonLabels()
  const [selected, setSelected] = useState(() => trainer ? [trainer] : [])
  const [nextTime, setNextTime] = useState('')
  const [times, setTimes] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const filtered = trainers.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()))
  const chosenTimes = [...new Set([...times, ...(nextTime ? [nextTime] : [])])].sort()
  const count = selected.length * chosenTimes.length
  const overLimit = count > 120 || selected.length > 50 || chosenTimes.length > 24

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!count || overLimit || busy) return
    const fields = new FormData(event.currentTarget)
    const nextDate = String(fields.get('date'))
    const capacity = String(fields.get('capacity') ?? '')
    setBusy(true)
    setError('')
    try {
      const result = await staffApi.openSlots({
        trainer_ids: selected,
        date: nextDate,
        times: chosenTimes,
        ...(capacity ? { capacity: Number(capacity) } : {}),
      })
      onSave(nextDate, result)
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  function addTime() {
    if (!nextTime || chosenTimes.length > 24) return
    setTimes(chosenTimes)
    setNextTime('')
  }

  return <Modal title={t('Open time slots')} busy={busy} onClose={onClose}>
    <form className="form-grid" onSubmit={save}>
      <p className="muted">{t('Choose trainers and start times for one date. Existing slots stay in place.')}</p>
      <fieldset className="slot-trainer-picker" disabled={busy}>
        <legend>{t('Trainers')}</legend>
        <label><span className="sr-only">{t('Search trainers')}</span><input type="search" placeholder={t('Search trainers')} value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <div className="slot-trainer-actions">
          <button className="text-link" type="button" disabled={!filtered.length} onClick={() => setSelected([...new Set([...selected, ...filtered.map((item) => item.id)])])}>{t('Select visible trainers')}</button>
          <button className="text-link" type="button" disabled={!selected.length} onClick={() => setSelected([])}>{t('Clear selection')}</button>
          <span className="muted">{t('{count} selected', { count: number(selected.length) })}</span>
        </div>
        <div className="slot-trainer-list">
          {filtered.map((item) => <label className="checkbox" key={item.id}>
            <input type="checkbox" checked={selected.includes(item.id)} onChange={(event) => {
              setSelected(event.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))
            }} />
            <span>{item.name}</span>
          </label>)}
          {!filtered.length && <p className="muted">{t('No trainers match your search.')}</p>}
        </div>
      </fieldset>
      <div className="form-pair">
        <label>{t('Date')}<input name="date" type="date" min={today()} defaultValue={date < today() ? today() : date} required disabled={busy} /></label>
        <label>{t('Spots in this time slot')}<input name="capacity" type="number" inputMode="numeric" min="1" max="32767" step="1" placeholder={t('Trainer default')} disabled={busy} /></label>
      </div>
      <div className="form-grid">
        <div className="slot-time-picker">
          <label>{t('Starts at (Yangon time)')} <input type="time" value={nextTime} onChange={(event) => setNextTime(event.target.value)} disabled={busy} /></label>
          <button className="button" type="button" onClick={addTime} disabled={!nextTime || busy || chosenTimes.length > 24}><Plus size={16} /> {t('Add time')}</button>
        </div>
        {!!times.length && <div className="slot-time-chips">
          {times.map((time) => <button className="button" key={time} type="button" disabled={busy} aria-label={t('Remove time {time}', { time })}
            onClick={() => setTimes(times.filter((item) => item !== time))}>{formatTime('2000-01-01T' + time + ':00+06:30')} <X aria-hidden="true" size={14} /></button>)}
        </div>}
        <p className="muted">{t('New sessions last {minutes} minutes.', { minutes: number(duration) })}</p>
      </div>
      {overLimit && <Notice error>{t('Choose trainers and times for up to 120 slots at a time.')}</Notice>}
      {error && <Notice error>{error}</Notice>}
      <div className="slot-trainer-actions">
        <span className="muted" aria-live="polite">{t('Slots to open: {count}', { count: number(count) })}</span>
        <button className="button primary" type="submit" disabled={busy || !count || overLimit}>{busy ? t('Saving…') : t('Open slots')}</button>
      </div>
    </form>
  </Modal>
}
