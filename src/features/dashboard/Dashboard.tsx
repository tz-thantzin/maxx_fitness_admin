import { useLocale } from '../../locales/locale'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { staffApi } from '../../lib/api/staff'
import { useResource } from '../../lib/useResource'
import { offsetDate, today, useYangonLabels } from '../../lib/yangon'
import { LoadError, Notice } from '../../lib/ui'
import { BookingTable } from '../bookings/Bookings'

async function loadDashboard() {
  const date = today()
  const tomorrow = offsetDate(date, 1)
  const upcomingThrough = offsetDate(date, 14)
  const [trainers, schedule, todaySessions, upcoming] = await Promise.all([
    staffApi.trainers(),
    staffApi.availability(tomorrow),
    staffApi.bookings({ from: date, to: date, status: 'confirmed' }),
    staffApi.bookings({ from: tomorrow, to: upcomingThrough, status: 'confirmed' }),
  ])
  return { trainers, schedule, todaySessions, upcoming, date, tomorrow, upcomingThrough }
}

export function Dashboard() {
  const { t } = useLocale()
  const { dayLabel } = useYangonLabels()
  const source = useResource(loadDashboard)
  const data = source.data
  return <>
    <div className="page-heading"><div><h1>{t('Dashboard')}</h1><p>{dayLabel(today())} · {t('Yangon time')}</p></div>
      <Link className="button primary" to="/availability">{t('Manage availability')} <ArrowRight size={16} /></Link>
    </div>
    {source.loading && <Notice>{t('Loading the schedule…')}</Notice>}
    {source.error && <LoadError error={source.error} retry={source.reload} />}
    {data && <>
      <section className="dashboard-section">
        <div className="section-heading"><h2>{t('Today’s sessions')}</h2>
          <Link className="text-link" to={`/bookings?from=${data.date}&to=${data.date}&status=confirmed`}>{t('View today’s bookings')}</Link></div>
        {data.todaySessions.bookings.length ? <BookingTable bookings={data.todaySessions.bookings.slice(0, 5)} />
          : <Notice>{t('No confirmed sessions today.')}</Notice>}
      </section>
      <section className="dashboard-section">
        <div className="section-heading"><h2>{t('Upcoming bookings')}</h2>
          <Link className="text-link" to={`/bookings?from=${data.tomorrow}&to=${data.upcomingThrough}&status=confirmed`}>{t('View next 14 days')}</Link></div>
        {data.upcoming.bookings.length ? <BookingTable bookings={data.upcoming.bookings.slice(0, 5)} />
          : <Notice>{t('No confirmed bookings in the next 14 days.')}</Notice>}
      </section>
      <section className="dashboard-section">
        <div className="section-heading"><div><h2>{t('Availability to review')}</h2><p className="muted">{dayLabel(data.tomorrow)}</p></div>
          <Link className="text-link" to={`/availability?date=${data.tomorrow}`}>{t('Open tomorrow’s schedule')}</Link></div>
        <ScheduleAttention data={data} />
      </section>
    </>}
  </>
}

function ScheduleAttention({ data }: { data: Awaited<ReturnType<typeof loadDashboard>> }) {
  const { t } = useLocale()
  const active = data.trainers.filter((trainer) => trainer.active)
  const pending = active.flatMap((trainer) => {
    const slots = data.schedule.slots.filter((slot) => slot.trainer_id === trainer.id)
    if (slots.length === 0) return [{ trainer, reason: t('No slots scheduled') }]
    if (slots.some((slot) => slot.blocked)) return [{ trainer, reason: t('Blocked time on the schedule') }]
    return []
  })
  if (!active.length) return <Notice>{t('No trainers are active.')} <Link className="text-link" to="/trainers">{t('Manage trainers')}</Link></Notice>
  if (!pending.length) return <Notice>{t('All active trainers have slots scheduled tomorrow.')}</Notice>
  return <ul className="attention">{pending.map(({ trainer, reason }) => <li key={trainer.id}>
    <div><strong>{trainer.name}</strong><p className="muted">{reason}</p></div>
    <Link className="text-link" to={`/availability?date=${data.tomorrow}&trainer_id=${trainer.id}`}>{t('Review schedule')}</Link>
  </li>)}</ul>
}
