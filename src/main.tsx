import { useLocale, LanguageSelect, LocaleProvider } from './locales/locale'
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { CalendarClock, CalendarDays, ContactRound, LayoutDashboard, LogOut, Shield, UserRound, Users } from 'lucide-react'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/600.css'
import '@fontsource/instrument-sans/700.css'
import { Accounts } from './features/accounts/Accounts'
import { MyAccount } from './features/accounts/MyAccount'
import { Availability } from './features/availability/Availability'
import { BookingDetail, Bookings } from './features/bookings/Bookings'
import { Members } from './features/members/Members'
import { Dashboard } from './features/dashboard/Dashboard'
import { Trainers } from './features/trainers/Trainers'
import { ApiError, messageOf } from './lib/api/client'
import { staffApi } from './lib/api/staff'
import type { User } from './lib/api/types'
import { LoadError, Notice } from './lib/ui'
import './styles.css'

const navigation = [
  { path: '/', name: 'Dashboard', icon: LayoutDashboard },
  { path: '/members', name: 'Members', icon: ContactRound },
  { path: '/trainers', name: 'Trainers', icon: Users },
  { path: '/availability', name: 'Availability', icon: CalendarClock },
  { path: '/bookings', name: 'Bookings', icon: CalendarDays },
  { path: '/account', name: 'My account', icon: UserRound },
] as const

function Brand() {
  const { t } = useLocale()
  return <Link className="brand" to="/" aria-label={t('MAXX Fitness staff home')}>
    <img src="/maxx-mark.svg" width="34" height="29" alt="" />
    <div><strong>MAXX FITNESS</strong><span>{t('Staff console')}</span></div>
  </Link>
}

function Login({ denied, passwordChanged, onLogin }: { denied: boolean; passwordChanged: boolean; onLogin: (user: User) => void }) {
  const { t } = useLocale()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    setBusy(true)
    try {
      onLogin(await staffApi.signIn(String(form.get('username')), String(form.get('password'))))
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return <main className="login-page">
    <div className="login-brand"><Brand /><LanguageSelect /></div>
    <h1>{t('Staff sign-in')}</h1>
    <p className="muted">{t('Sign in with your MAXX Fitness staff account.')}</p>
    {passwordChanged && <Notice>{t('Password changed. Sign in with your new password.')}</Notice>}
    {denied && <Notice error>{t('This account does not have staff access. Sign in with a staff account.')}</Notice>}
    {error && <Notice error>{error}</Notice>}
    <form className="form-grid" onSubmit={submit}>
      <label>{t('Username')} <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={32} required /></label>
      <label>{t('Password')} <input name="password" type="password" autoComplete="current-password" required /></label>
      <button className="button primary" type="submit" disabled={busy}>{busy ? t('Signing in…') : t('Sign in')}</button>
    </form>
  </main>
}

function StaffLayout({ user, onLogout }: { user: User; onLogout: () => void }) {
  const { t } = useLocale()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function signOut() {
    setBusy(true)
    setError('')
    try {
      await staffApi.signOut()
      onLogout()
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return <div className="workspace">
    <a className="skip-link" href="#main-content">{t('Skip to content')}</a>
    <aside className="sidebar">
      <Brand />
      <nav aria-label={t('Staff pages')}>{navigation.map(({ path, name, icon: Icon }) => <NavLink end={path === '/'} key={path} to={path}><Icon size={17} aria-hidden="true" />{t(name)}</NavLink>)}
        {(user.role === 'owner' || user.role === 'admin') && <NavLink to="/staff-accounts"><Shield size={17} aria-hidden="true" />{t('Staff accounts')}</NavLink>}
      </nav>
      <div className="staff-identity">
        <LanguageSelect />
        <span title={user.username}>{user.username}</span>
        <button className="text-link" disabled={busy} onClick={signOut}><LogOut size={16} aria-hidden="true" /> {busy ? t('Signing out…') : t('Sign out')}</button>
      </div>
    </aside>
    <main className="main-panel" id="main-content" tabIndex={-1}>{error && <Notice error>{error}</Notice>}<Outlet /></main>
  </div>
}

function AppRoutes() {
  const { t } = useLocale()
  useEffect(() => { document.title = t('Staff console | MAXX Fitness') }, [t])
  const location = useLocation()
  const [user, setUser] = useState<User | null>(null)
  const [passwordChanged, setPasswordChanged] = useState(false)
  const canManage = user?.role === 'owner' || user?.role === 'admin'
  const [denied, setDenied] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const onLogin = useCallback((identity: User) => {
    setPasswordChanged(false)
    setDenied(identity.role === 'member')
    setUser(identity.role === 'member' ? null : identity)
  }, [])
  const check = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      onLogin(await staffApi.session())
    } catch (failure) {
      if (!(failure instanceof ApiError && failure.status === 401)) setError(messageOf(failure))
    } finally {
      setLoading(false)
    }
  }, [onLogin])
  useEffect(() => { void check() }, [check])
  useEffect(() => {
    function reset(event: Event) {
      setUser(null)
      setDenied((event as CustomEvent<number>).detail === 403)
    }
    window.addEventListener('staff-session-error', reset)
    return () => window.removeEventListener('staff-session-error', reset)
  }, [])
  const desired = new URLSearchParams(location.search).get('returnTo') ?? '/'
  const target = /^\/(?:$|(?:members|trainers|availability|bookings|account|staff-accounts)(?:[/?]|$))/.test(desired) ? desired : '/'
  const back = location.pathname + location.search
  const signIn = <Navigate to={`/login?returnTo=${encodeURIComponent(back)}`} replace />
  const wait = <main className="login-page"><Brand /><Notice>{t('Checking staff sign-in…')}</Notice></main>
  const unavailable = <main className="login-page"><Brand /><LoadError error={error} retry={check} /><Link className="text-link" to="/login">{t('Go to sign-in')}</Link></main>

  return <Routes>
    <Route path="/login" element={loading ? wait : user ? <Navigate to={target} replace /> : <Login key={location.key} onLogin={onLogin} denied={denied} passwordChanged={passwordChanged} />} />
    <Route element={loading ? wait : error && !user ? unavailable : user ? <StaffLayout user={user} onLogout={() => setUser(null)} /> : signIn}>
      <Route index element={<Dashboard />} />
      <Route path="members" element={<Members canDelete={canManage} />} />
      <Route path="trainers" element={<Trainers canDelete={canManage} />} />
      <Route path="availability" element={<Availability />} />
      <Route path="bookings" element={<Bookings />} />
      <Route path="bookings/:id" element={<BookingDetail />} />
      <Route path="account" element={user && <MyAccount user={user} onChanged={() => {
        setPasswordChanged(true)
        setUser(null)
      }} />} />
      <Route path="staff-accounts" element={user && canManage
        ? <Accounts role={user.role === 'owner' ? 'owner' : 'admin'} viewerId={user.id} />
        : <Notice error>{t('An owner or admin account is required.')}</Notice>} />
      <Route path="*" element={<div className="page-heading"><h1>{t('Page not found')}</h1><Link className="button primary" to="/">{t('Go to dashboard')}</Link></div>} />
    </Route>
  </Routes>
}

createRoot(document.getElementById('root')!).render(<LocaleProvider><BrowserRouter><AppRoutes /></BrowserRouter></LocaleProvider>)
