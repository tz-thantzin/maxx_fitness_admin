import { useLocale } from '../../locales/locale'
import { useCallback, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { messageOf } from '../../lib/api/client'
import { staffApi } from '../../lib/api/staff'
import type { StaffBooking } from '../../lib/api/types'
import { useResource } from '../../lib/useResource'
import { offsetDate, today, useYangonLabels } from '../../lib/yangon'
import { LoadError, Modal, Notice, Status } from '../../lib/ui'

export function BookingTable({ bookings, search = '' }: { bookings: StaffBooking[]; search?: string }) {
  const { t } = useLocale()
  const { dayLabel, timeLabel } = useYangonLabels()
  return <div className="table-wrap"><table>
    <thead><tr><th>{t('Trainer')}</th><th>{t('Member')}</th><th>{t('Date')}</th><th>{t('Time (Yangon)')}</th><th>{t('Status')}</th><th><span className="sr-only">{t('Actions')}</span></th></tr></thead>
    <tbody>{bookings.map((booking) => {
      const member = booking.member
      return <tr key={booking.id}>
        <th scope="row">{booking.trainer_name}</th>
        <td className="booking-member" data-label={t('Member')}>
          {member ? <>
            <strong>{member.name}</strong>
            <span className="member-id">{member.member_id}</span>
            {member.phone && <span className="booking-member-contact" dir="ltr">{member.phone}</span>}
            {member.email && <span className="booking-member-contact" dir="ltr">{member.email}</span>}
          </> : <span className="muted">{t('Member details unavailable')}</span>}
        </td>
        <td data-label={t('Date')}>{dayLabel(booking.starts_at)}</td>
        <td data-label={t('Time')}>{timeLabel(booking.starts_at)}–{timeLabel(booking.ends_at)}</td>
        <td data-label={t('Status')}><Status>{booking.status}</Status></td>
        <td><Link className="text-link" to={`/bookings/${booking.id}${search}`} aria-label={t('View {name} booking at {time} on {date}', { name: member?.name ?? booking.trainer_name, time: timeLabel(booking.starts_at), date: dayLabel(booking.starts_at) })}>{t('View')}</Link></td>
      </tr>
    })}</tbody>
  </table></div>
}

export function Bookings() {
  const { t } = useLocale()
  const { number } = useYangonLabels()
  const [params, setParams] = useSearchParams()
  const trainer_id = params.get('trainer_id') ?? ''
  const from = params.get('from') ?? today()
  const to = params.get('to') ?? offsetDate(today(), 14)
  const status = params.get('status') ?? ''
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const next = useCallback(() => staffApi.bookings({ trainer_id, from, to, status, page: String(page) }), [trainer_id, from, to, status, page])
  const resource = useResource(next)
  const trainers = useResource(staffApi.trainers)
  const filters = { trainer_id, from, to, status }
  const change = (name: string, value: string) => setParams({ ...filters, [name]: value })
  const search = `?${new URLSearchParams({ ...filters, page: String(page) })}`

  return <>
    <div className="page-heading"><div><h1>{t('Bookings')}</h1><p>{t('Review reservations and member details in Yangon time.')}</p></div></div>
    {trainers.error && <LoadError error={trainers.error} retry={trainers.reload} />}
    <div className="filters">
      <label>{t('Trainer')} <select value={trainer_id} onChange={(event) => change('trainer_id', event.target.value)}>
        <option value="">{t('All trainers')}</option>
        {trainers.data?.map((trainer) => <option value={trainer.id} key={trainer.id}>{trainer.name}</option>)}
      </select></label>
      <label>{t('From')} <input type="date" value={from} onChange={(event) => change('from', event.target.value)} /></label>
      <label>{t('Through')} <input type="date" value={to} onChange={(event) => change('to', event.target.value)} /></label>
      <label>{t('Status')} <select value={status} onChange={(event) => change('status', event.target.value)}>
        <option value="">{t('All statuses')}</option><option value="confirmed">{t('Confirmed')}</option><option value="cancelled">{t('Cancelled')}</option>
      </select></label>
    </div>
    {resource.loading && <Notice>{t('Loading bookings…')}</Notice>}
    {resource.error && <LoadError error={resource.error} retry={resource.reload} />}
    {resource.data?.bookings.length === 0 && <Notice>{t('No bookings match these filters.')}</Notice>}
    {!!resource.data?.bookings.length && <BookingTable bookings={resource.data.bookings} search={search} />}
    {(page > 1 || resource.data?.hasMore) && <nav className="pagination" aria-label={t('Booking pages')}>
      <button className="button" disabled={page <= 1} onClick={() => change('page', String(page - 1))}>{t('Previous')}</button>
      <span>{t('Page {page}', { page: number(page) })}</span>
      <button className="button" disabled={!resource.data?.hasMore} onClick={() => change('page', String(page + 1))}>{t('Next')}</button>
    </nav>}
  </>
}

export function BookingDetail() {
  const { t } = useLocale()
  const { dayLabel, timeLabel } = useYangonLabels()
  const { id } = useParams()
  const [params] = useSearchParams()
  const next = useCallback(() => id ? staffApi.booking(id) : undefined, [id])
  const resource = useResource(next)
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const details = resource.data
  async function cancel() {
    if (!id || busy) return
    setBusy(true)
    setError('')
    try {
      await staffApi.cancel(id)
      setShow(false)
      setMessage(t('Booking cancelled.'))
      resource.reload()
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <Link className="text-link back-link" to={`/bookings?${params}`}>{t('← Back to bookings')}</Link>
    <div className="page-heading"><div><h1>{t('Booking details')}</h1><p>{t('Reservation and member information.')}</p></div>
      {details?.booking.can_cancel && <button className="button" onClick={() => { setError(''); setShow(true) }}>{t('Cancel booking')}</button>}
    </div>
    {message && <Notice>{message}</Notice>}
    {resource.loading && <Notice>{t('Loading booking…')}</Notice>}
    {resource.error && <LoadError error={resource.error} retry={resource.reload} />}
    {details && <div className="detail">
      <div><h2>{t('Session')}</h2><dl>
        <dt>{t('Trainer')}</dt><dd>{details.booking.trainer_name}</dd>
        <dt>{t('Date')}</dt><dd>{dayLabel(details.booking.starts_at)}</dd>
        <dt>{t('Time')}</dt><dd>{timeLabel(details.booking.starts_at)}–{timeLabel(details.booking.ends_at)} {t('(Yangon)')}</dd>
        <dt>{t('Status')}</dt><dd><Status>{details.booking.status}</Status></dd>
        <dt>{t('Reservation ID')}</dt><dd>{details.booking.id}</dd>
        <dt>{t('Booked')}</dt><dd>{t('{date} at {time}', { date: dayLabel(details.booking.created_at), time: timeLabel(details.booking.created_at) })}</dd>
        {details.booking.cancelled_at && <><dt>{t('Cancelled')}</dt><dd>{t('{date} at {time}', { date: dayLabel(details.booking.cancelled_at), time: timeLabel(details.booking.cancelled_at) })}</dd></>}
      </dl></div>
      <div><h2>{t('Member')}</h2><dl>
        <dt>{t('Member ID')}</dt><dd>{details.member.member_id ?? details.member.id}</dd>
        {details.member.name && <><dt>{t('Name')}</dt><dd>{details.member.name}</dd></>}
        {details.member.email && <><dt>{t('Email')}</dt><dd>{details.member.email}</dd></>}
        {details.member.phone && <><dt>{t('Phone')}</dt><dd>{details.member.phone}</dd></>}
      </dl></div>
    </div>}
    {show && details && <Modal title={t('Cancel this booking?')} busy={busy} onClose={() => setShow(false)}>
      <p>{t('{trainer} · {date} at {time} Yangon time.', { trainer: details.booking.trainer_name, date: dayLabel(details.booking.starts_at), time: timeLabel(details.booking.starts_at) })}</p>
      {error && <Notice error>{error}</Notice>}
      <div className="actions"><button className="button" autoFocus disabled={busy} onClick={() => setShow(false)}>{t('Keep booking')}</button>
        <button className="button primary" disabled={busy} onClick={cancel}>{busy ? t('Cancelling…') : t('Yes, cancel booking')}</button></div>
    </Modal>}
  </>
}
