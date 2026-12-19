import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { UserButton, useAuth, useUser, SignedIn, SignedOut } from '@clerk/clerk-react'
import { CalendarCheck, Check, ChevronDown, Database, Globe2, HeartHandshake, Home, Inbox, LayoutDashboard, LogIn, Menu, Moon, Sun, Sparkles, Stethoscope, Users, X, Mail } from 'lucide-react'
import { isSecretaryRole, normalizeRole } from '../lib/bookings'
import { getUnreadEnquiryCount, INQUIRIES_CHANGED_EVENT } from '../lib/recordsApi'
import { locales, useLocale } from '../contexts/LocaleContext'
// import { useCart } from '../contexts/CartContext'

export default function Navbar() {
  const { user } = useUser()
  const { language, setLanguage, t } = useLocale()
  const brandName = language === 'ar' ? 'عيادة الأسنان' : t('Dentist')
  const { getToken } = useAuth()
  const role = normalizeRole(user?.publicMetadata?.role)
  const isAdmin = ['admin', 'superadmin'].includes(role)
  const isSecretary = isSecretaryRole(role)
  const loc = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [languageOpen, setLanguageOpen] = useState(false)
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('theme')
    return savedTheme === 'dark'
  })

  useEffect(() => {
    const theme = isDarkMode ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    localStorage.setItem('theme', theme)
  }, [isDarkMode])

  useEffect(() => {
    setUnreadCount(0)
    if (!user?.id || !(isAdmin || isSecretary)) return
    let controller
    const refresh = () => {
      if (document.visibilityState === 'hidden') return
      controller?.abort()
      const current = new AbortController()
      controller = current
      getUnreadEnquiryCount(getToken, current.signal).then(({ unread }) => {
        if (!current.signal.aborted) setUnreadCount(unread)
      }).catch(() => { /* Keep the last known count during temporary connection failures. */ })
    }
    refresh()
    const interval = window.setInterval(refresh, 60000)
    window.addEventListener(INQUIRIES_CHANGED_EVENT, refresh)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller?.abort()
      window.clearInterval(interval)
      window.removeEventListener(INQUIRIES_CHANGED_EVENT, refresh)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [getToken, isAdmin, isSecretary, user?.id])

  const active = (path) =>
    loc.pathname === path
      ? 'sidebar-nav-active bg-blue text-blue-700 font-semibold'
      : 'text-gray-600 hover:bg-blue hover:text-blue-700'

  const labelClass = 'whitespace-nowrap lg:max-w-0 lg:overflow-hidden lg:opacity-0 lg:transition-all lg:duration-200 lg:group-hover/sidebar:max-w-40 lg:group-hover/sidebar:opacity-100'

  const navLinks = (
    <div className="flex min-h-0 flex-col gap-1 overflow-y-auto">
      <Link
        to="/"
        onClick={() => setMobileOpen(false)}
        className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active('/')}`}
      >
        <Home size={18} className="shrink-0" />
        <span className={labelClass}>{t('Home')}</span>
      </Link>
      <Link to="/services" onClick={() => setMobileOpen(false)} className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active('/services')}`}>
        <Sparkles size={18} className="shrink-0" />
        <span className={labelClass}>{t('Services')}</span>
      </Link>
      <Link to="/about" onClick={() => setMobileOpen(false)} className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active('/about')}`}>
        <HeartHandshake size={18} className="shrink-0" />
        <span className={labelClass}>{t('About Us')}</span>
      </Link>
      <Link to="/contact" onClick={() => setMobileOpen(false)} className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active('/contact')}`}>
        <Mail size={18} className="shrink-0" />
        <span className={labelClass}>{t('Contact Us')}</span>
      </Link>
      <SignedIn>
        {(isAdmin || isSecretary) && <Link
          to="/contact/inbox"
          onClick={() => setMobileOpen(false)}
          title={unreadCount > 0 ? `Inquiries (${unreadCount} unread)` : 'Inquiries'}
          aria-label={unreadCount > 0 ? `Inquiries, ${unreadCount} unread messages` : 'Inquiries'}
          className={`sidebar-nav-item relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active('/contact/inbox')}`}
        >
          <span className="relative inline-flex shrink-0">
            <Inbox size={18} />
          </span>
          <span className={labelClass}>{t('Inquiries')}</span>
          {unreadCount > 0 && <span aria-hidden="true" className="ml-auto h-2 w-2 shrink-0 rounded-full bg-emerald-500 md:absolute md:right-2 md:top-2 md:group-hover/sidebar:static" />}
        </Link>}
        <Link
          to="/doctors"
          onClick={() => setMobileOpen(false)}
          className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${loc.pathname.startsWith('/doctors') ? 'sidebar-nav-active bg-blue text-blue-700 font-semibold' : 'text-gray-600 hover:bg-blue hover:text-blue-700'}`}
        >
          <Stethoscope size={18} className="shrink-0" />
          <span className={labelClass}>{t('Doctors')}</span>
        </Link>
        {isAdmin && <Link
          to="/admin/dashboard"
          onClick={() => setMobileOpen(false)}
          className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active('/admin/dashboard')}`}
        >
          <LayoutDashboard size={18} className="shrink-0" />
          <span className={labelClass}>{t('Admin Dashboard')}</span>
        </Link>}
        <Link
          to="/appointments"
          onClick={() => setMobileOpen(false)}
          className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active('/appointments')}`}
        >
          <CalendarCheck size={18} className="shrink-0" />
          <span className={labelClass}>{t('Appointments')}</span>
        </Link>
        <Link
          to={isAdmin || isSecretary ? '/patients' : '/my-profile'}
          onClick={() => setMobileOpen(false)}
          className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active(isAdmin || isSecretary ? '/patients' : '/my-profile')}`}
        >
          <Users size={18} className="shrink-0" />
          <span className={labelClass}>{t(isAdmin || isSecretary ? 'Patients' : 'My Profile')}</span>
        </Link>
        {isAdmin && <Link
          to="/users"
          onClick={() => setMobileOpen(false)}
          className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active('/users')}`}
        >
          <Database size={18} className="shrink-0" />
          <span className={labelClass}>{t('User Records')}</span>
        </Link>}
        {isAdmin && <Link
          to="/db"
          onClick={() => setMobileOpen(false)}
          className={`sidebar-nav-item flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active('/db')}`}
        >
          <Database size={18} className="shrink-0" />
          <span className={labelClass}>DB</span>
        </Link>}
      </SignedIn>
    </div>
  )

  const accountControls = (
    <div className="shrink-0 border-t pt-4">
      <button
        type="button"
        onClick={() => setIsDarkMode((enabled) => !enabled)}
        className="mb-3 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-600 transition hover:bg-blue hover:text-blue-700"
        aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {isDarkMode ? <Moon size={18} className="shrink-0" /> : <Sun size={18} className="shrink-0" />}
        <span className={labelClass}>{t(isDarkMode ? 'Dark mode' : 'Light mode')}</span>
      </button>
      <SignedIn>
        <div className="flex items-center justify-center gap-2 md:justify-center md:group-hover/sidebar:justify-between">
          <UserButton afterSignOutUrl="/" />
          <div className="relative hidden lg:block lg:max-w-0 lg:overflow-hidden lg:opacity-0 lg:transition-all lg:duration-200 lg:group-hover/sidebar:max-w-48 lg:group-hover/sidebar:overflow-visible lg:group-hover/sidebar:opacity-100">
            <button type="button" onClick={() => setLanguageOpen((open) => !open)} aria-label="Choose language" aria-expanded={languageOpen} className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-2 text-xs font-semibold text-gray-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700">
              <Globe2 size={15} /><span>{locales.find((item) => item.code === language)?.native || 'English'}</span><ChevronDown size={13} />
            </button>
            {languageOpen && <div role="menu" aria-label="Language" className="absolute bottom-full start-0 z-50 mb-2 w-60 overflow-hidden rounded-xl border border-gray-200 bg-white p-1 shadow-xl dark:border-slate-600 dark:bg-slate-800">
              {locales.map((item) => <button key={item.code} type="button" role="menuitemradio" aria-checked={language === item.code} onClick={() => { setLanguage(item.code); setLanguageOpen(false) }} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-gray-700 transition hover:bg-blue-50 dark:text-slate-100 dark:hover:bg-slate-700">
                <span>{item.native} <span className="text-xs text-gray-400 dark:text-slate-400">({item.label})</span></span>{language === item.code && <Check size={16} className="text-blue-600 dark:text-blue-400" />}
              </button>)}
            </div>}
          </div>
          <span className="hidden text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full capitalize md:group-hover/sidebar:inline-block">{t(role)}</span>
        </div>
      </SignedIn>
      <SignedOut>
        <button
          onClick={() => {
            setMobileOpen(false)
            navigate('/sign-in')
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <LogIn size={16} className="shrink-0" />
        <span className={labelClass}>{t('Sign In')}</span>
        </button>
      </SignedOut>
    </div>
  )

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b bg-white px-4 shadow-sm lg:hidden">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-blue-700">
          <img src="/dentist.png" alt="" className="h-8 w-8 shrink-0" />
          <span className="sr-only min-[400px]:not-sr-only">{brandName}</span>
        </Link>
        <div className="flex items-center gap-2">
          <SignedIn>
            <UserButton afterSignOutUrl="/" />
            <div className="relative">
              <button type="button" onClick={() => setLanguageOpen((open) => !open)} aria-label="Choose language" aria-expanded={languageOpen} className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-2 text-xs font-semibold text-gray-700 shadow-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                <Globe2 size={15} /><span>{locales.find((item) => item.code === language)?.native || 'English'}</span><ChevronDown size={13} />
              </button>
              {languageOpen && <div role="menu" aria-label="Language" className="absolute end-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-gray-200 bg-white p-1 shadow-xl dark:border-slate-600 dark:bg-slate-800">
                {locales.map((item) => <button key={item.code} type="button" role="menuitemradio" aria-checked={language === item.code} onClick={() => { setLanguage(item.code); setLanguageOpen(false) }} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 dark:text-slate-100 dark:hover:bg-slate-700"><span>{item.native} <span className="text-xs text-gray-400 dark:text-slate-400">({item.label})</span></span>{language === item.code && <Check size={16} className="text-blue-600 dark:text-blue-400" />}</button>)}
              </div>}
            </div>
          </SignedIn>
          <button
            onClick={() => setMobileOpen((open) => !open)}
            className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      <aside className="group/sidebar fixed inset-y-0 start-0 z-40 hidden w-20 flex-col overflow-visible border-e bg-white px-4 py-5 shadow-sm transition-[width] duration-200 hover:w-64 lg:flex">
        <Link to="/" className="mb-8 flex items-center gap-3 px-2 text-xl font-bold text-blue-700">
          <img src="/dentist.png" alt="" className="h-9 w-9 shrink-0" />
          <span className={labelClass}>{brandName}</span>
        </Link>
        <nav className="flex min-h-0 flex-1 flex-col justify-between">
          {navLinks}
          {accountControls}
        </nav>
      </aside>

      {mobileOpen && (
        <div
          id="mobile-navigation"
          className="fixed inset-x-0 top-16 z-30 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-gray-200 bg-white px-4 py-4 shadow-lg lg:hidden"
        >
          <nav className="mx-auto flex max-w-7xl flex-col gap-4">
            {navLinks}
            {accountControls}
          </nav>
        </div>
      )}
    </>
  )
}

