import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth, useUser } from '@clerk/clerk-react'
import { BadgeCheck, CalendarDays, Clock3, ClipboardList, UserRound, XCircle } from 'lucide-react'
import {
  getBookingStatus,
  getStatusClasses,
  getStatusLabel,
  isArchivedBooking,
  isSecretaryRole,
} from '../lib/bookings'
import { findProfileForBooking } from '../lib/patientProfiles'
import { getAppointments, getProfiles, getServices, updateAppointment } from '../lib/recordsApi'
import AppointmentsLoading from '../components/AppointmentsLoading'
import AppointmentsTabs from '../components/AppointmentsTabs'
import PaginationControls from '../components/PaginationControls'
import PaymentManager from '../components/PaymentManager'
import { localDate, money } from '../lib/finance'
import { formatAppointmentDate, formatAppointmentTime } from '../lib/appointmentDateTime'

function sortByAppointmentDate(bookings, order = 'oldest') {
  return [...bookings].sort((a, b) => {
    const aTime = new Date(`${a.date}T${a.time || '00:00'}`).getTime()
    const bTime = new Date(`${b.date}T${b.time || '00:00'}`).getTime()
    return order === 'newest' ? bTime - aTime : aTime - bTime
  })
}

export default function SecretaryAppointmentsPage() {
  const { user, isLoaded } = useUser()
  const { getToken, sessionId } = useAuth()
  const token = useRef(getToken)
  token.current = getToken
  const userId = user?.id
  const [profiles, setProfiles] = useState([])
  const [bookings, setBookings] = useState([])
  const [servicesById, setServicesById] = useState({})
  const [dentistsById, setDentistsById] = useState({})
  const [showArchived, setShowArchived] = useState(false)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [dateOrder, setDateOrder] = useState('newest')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState(localDate)
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const role = user?.publicMetadata?.role || 'client'
  const canApproveAppointments = isSecretaryRole(role)
  const now = Date.now()

  useEffect(() => {
    if (!isLoaded || !userId || !canApproveAppointments) return
    let active = true
    setLoading(true)
    Promise.all([getAppointments(() => token.current()), getProfiles(() => token.current()), getServices(() => token.current())]).then(([items, profileItems, services]) => {
      if (!active) return
      setBookings(sortByAppointmentDate(items))
      setProfiles(profileItems)
      setServicesById(Object.fromEntries(services.map((service) => [service.id, service])))
      setDentistsById(Object.fromEntries(services.flatMap((service) => (service.dentists || []).map((dentist) => [dentist.id, dentist.name]))))
    }).catch(console.error).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [isLoaded, canApproveAppointments, userId, sessionId])

  const activeBookings = useMemo(
    () => bookings.filter((booking) => !isArchivedBooking(booking, now)),
    [bookings, now],
  )
  const archivedBookings = useMemo(
    () => bookings.filter((booking) => isArchivedBooking(booking, now)),
    [bookings, now],
  )
  const hasFilters = Boolean(fromDate || toDate || paymentFilter !== 'all' || statusFilter !== 'all')
  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate)
  const visibleBookings = useMemo(() => {
    const items = showArchived ? archivedBookings : activeBookings
    return sortByAppointmentDate(items.filter((booking) => {
      if (invalidDateRange) return false
      if (fromDate && booking.date < fromDate) return false
      if (toDate && booking.date > toDate) return false
      if (statusFilter !== 'all' && getBookingStatus(booking) !== statusFilter) return false
      const paymentStatus = !booking.billing?.status || booking.billing.status === 'not_billed' ? 'unpaid' : booking.billing.status
      return paymentFilter === 'all' || paymentStatus === paymentFilter
    }), dateOrder)
  }, [activeBookings, archivedBookings, showArchived, dateOrder, fromDate, toDate, paymentFilter, statusFilter, invalidDateRange])
  const pageSize = 6
  const pageCount = Math.ceil(visibleBookings.length / pageSize)
  const pageBookings = visibleBookings.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => { setPage(1) }, [showArchived, dateOrder, fromDate, toDate, paymentFilter, statusFilter])
  useEffect(() => { if (page > Math.max(1, pageCount)) setPage(Math.max(1, pageCount)) }, [page, pageCount])

  const clearFilters = () => {
    setFromDate('')
    setToDate(localDate())
    setPaymentFilter('all')
    setStatusFilter('all')
    setDateOrder('newest')
    setPage(1)
  }

  const counts = useMemo(
    () =>
      (showArchived ? archivedBookings : activeBookings).reduce(
        (totals, booking) => {
          totals[getBookingStatus(booking)] += 1
          return totals
        },
        { pending: 0, approved: 0, declined: 0, archived: 0 },
      ),
    [activeBookings, archivedBookings, showArchived],
  )

  const updateStatus = async (id, status) => {
    const now = new Date().toISOString()
    const nextBookings = bookings.map((booking) => {
      if (booking.id !== id) return booking

      return {
        ...booking,
        status,
        updatedAt: now,
        approvedAt: status === 'approved' ? now : booking.approvedAt || null,
        approvedBy: status === 'approved' ? user.id : booking.approvedBy || null,
        declinedAt: status === 'declined' ? now : null,
        declinedBy: status === 'declined' ? user.id : null,
      }
    })

    const updated = nextBookings.find((booking) => booking.id === id)
    await updateAppointment(getToken, updated)
    setBookings(sortByAppointmentDate(nextBookings))
  }

  if (!isLoaded || (user && canApproveAppointments && loading)) {
    return (
      <div className="min-h-full px-4 py-8">
        <AppointmentsLoading />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/sign-in?redirect_url=/secretary/appointments" replace />
  }

  if (!canApproveAppointments) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Staff access only</h1>
        <p className="mt-2 text-slate-600">Appointment approvals are available to secretary and administrator accounts.</p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          Back Home
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-full">
      <main className="appointments-page appointments-staff-page mx-auto my-5 flex max-w-6xl flex-col gap-6 px-4 py-6 sm:my-8 sm:gap-8 sm:px-7 sm:py-8">
      <div className="appointments-page-heading flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="appointments-eyebrow">YOUR CLINIC</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900 sm:text-4xl">
            {showArchived ? 'Archived Appointments' : 'Appointments'}
          </h1>
          <p className="mt-2 text-slate-600">
            {showArchived
              ? 'Review declined appointments and approved appointments whose date has already passed.'
              : 'Review sent appointment requests and approve or decline them.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/reservation"
            className="appointments-new-button inline-flex rounded-full px-5 py-3 text-sm font-semibold text-white transition"
          >
            + New Appointment
          </Link>
        </div>
      </div>

      <AppointmentsTabs showArchived={showArchived} onChange={setShowArchived} />

      <section aria-label="Appointment filters" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-sm font-medium text-slate-700">Sort by date
            <select value={dateOrder} onChange={(event) => setDateOrder(event.target.value)} className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">From date
            <input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} className="mt-2 block w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900" />
          </label>
          <label className="text-sm font-medium text-slate-700">To date
            <input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value || localDate())} className="mt-2 block w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900" />
          </label>
          <label className="text-sm font-medium text-slate-700">Payment status
            <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)} className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900">
              <option value="all">All</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partially paid</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Approval status
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900">
              <option value="all">All statuses</option>
              <option value="approved">Approved</option>
              <option value="declined">Declined</option>
              <option value="pending">Pending</option>
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-slate-500" role="status">{visibleBookings.length} {visibleBookings.length === 1 ? 'appointment' : 'appointments'} in {showArchived ? 'Archives' : 'Appointments'}</p>
          <button type="button" onClick={clearFilters} className="font-semibold text-blue-600 hover:text-blue-700">Reset filters</button>
        </div>
        {invalidDateRange && <p role="alert" className="mt-2 text-sm text-red-600">From date must be on or before To date.</p>}
      </section>

      <div className="appointments-staff-content">
      <div className="appointments-staff-list">
      {visibleBookings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-semibold text-slate-900">
            {hasFilters ? 'No appointments match your filters' : showArchived ? 'No archived appointments' : 'No active appointments'}
          </h2>
          <p className="mt-2 text-slate-600">
            {hasFilters ? 'Adjust or reset the filters, or check the other tab.' : showArchived
              ? 'Declined appointments and past approved appointments will show here.'
              : 'Client requests will appear here when they are submitted.'}
          </p>
        </div>
      ) : showArchived ? (
        <div className="space-y-3">
          {pageBookings.map((booking) => {
            const status = getBookingStatus(booking)

            return (
              <article key={booking.id} className="appointment-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 text-left">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-lg font-semibold text-slate-900">{booking.name}</h2>
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${getStatusClasses(status)}`}>{getStatusLabel(status)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">{booking.time && `${formatAppointmentTime(booking.time)} · `}{formatAppointmentDate(booking.date)}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600">
                      <span>{serviceLabel(booking, servicesById)}</span>
                      {dentistsById[booking.dentistId || booking.dentist_id] && <span>{dentistLabel(booking, dentistsById)}</span>}
                    </div>
                  </div>
                  <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:items-end sm:border-0 sm:pt-0">
                    <p className="text-sm text-slate-500">{booking.billing?.chargedCents != null ? <><span className="font-semibold text-slate-900">{money(booking.billing.chargedCents)}</span> charged{booking.billing.remainingCents > 0 && <> &middot; {money(booking.billing.remainingCents)} remaining</>}</> : 'No charge confirmed'}</p>
                    <PaymentManager appointment={booking} onBillingChange={(id, billing) => setBookings((items) => items.map((entry) => entry.id === id ? { ...entry, billing } : entry))} />
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <>
        <div className="space-y-4">
          {pageBookings.map((booking) => {
            const status = getBookingStatus(booking)
            const profile = findProfileForBooking(profiles, booking)

            return (
              <article key={booking.id} className="appointment-card staff-appointment-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="staff-appointment-top">
                  <div className="staff-appointment-person">
                    <span className="staff-appointment-avatar" aria-hidden="true">{getInitials(booking.name)}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-slate-900">{booking.name}</h2>
                        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${getStatusClasses(status)}`}>
                          {getStatusLabel(status)}
                        </span>
                      </div>
                      <span className="staff-appointment-service">{serviceLabel(booking, servicesById)}</span>
                    </div>
                  </div>
                  <div className={`staff-status-box is-${status}`}>
                    <span>{status === 'approved' ? <BadgeCheck size={18}/> : status === 'declined' ? <XCircle size={18}/> : <Clock3 size={18}/>}</span>
                    <div><p>{status === 'approved' ? 'Appointment approved' : status === 'declined' ? 'Request declined' : 'Needs your review'}</p><strong>{booking.time ? `${formatAppointmentTime(booking.time)} · ` : ''}{formatAppointmentDate(booking.date)}</strong></div>
                  </div>
                </div>

                <div className="staff-appointment-facts">
                  <div><span><Clock3 size={18}/></span><p>Time & duration<strong>{formatAppointmentTime(booking.time)}{booking.duration ? ` · ${booking.duration} min` : ''}</strong></p></div>
                  <div><span><CalendarDays size={18}/></span><p>Date<strong>{formatAppointmentDate(booking.date)}</strong></p></div>
                  <div><span><ClipboardList size={18}/></span><p>Dentist<strong>{dentistLabel(booking, dentistsById)}</strong></p></div>
                  <div><span><UserRound size={18}/></span><p>Price<strong>{priceLabel(booking, servicesById)}</strong></p></div>
                </div>

                <div className="staff-appointment-extra">
                  <div className="staff-appointment-notes">
                    {booking.medicalIssue && <p><b>Reason for visit</b>{booking.medicalIssue}</p>}
                    <p><b>Emergency level</b>{booking.emergencyLevel || 'Not specified'}</p>
                    {booking.dateOfBirth && <p><b>Date of birth</b>{booking.dateOfBirth}</p>}
                    {booking.guardianContact && <p><b>Guardian</b>{booking.guardianContact}</p>}
                  </div>
                  <div className="staff-appointment-actions">
                    <PaymentManager appointment={booking} onBillingChange={(id, billing) => setBookings((items) => items.map((entry) => entry.id === id ? { ...entry, billing } : entry))} />
                    {profile && (
                      <Link
                        to={`/patients/${profile.id}`}
                        className="rounded-full border border-sky-200 px-5 py-2.5 text-sm font-semibold text-sky-700 transition hover:bg-sky-50"
                      >
                        Patient Details
                      </Link>
                    )}
                    {status !== 'approved' && <button
                      type="button"
                      onClick={() => updateStatus(booking.id, 'approved')}
                      disabled={status === 'approved'}
                      className="rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Approve
                    </button>}
                    {status !== 'approved' && <button
                      type="button"
                      onClick={() => updateStatus(booking.id, 'declined')}
                      disabled={status === 'declined'}
                      className="rounded-full border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Decline
                    </button>}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
        <div className="rounded-2xl border border-sky-100 bg-sky-50/80 p-4 text-sm text-sky-800">
          Approved appointments whose date has passed and declined appointments will be hidden in the Archives tab.
        </div>
        </>
      )}
      <PaginationControls page={page} pageCount={pageCount} total={visibleBookings.length} pageSize={pageSize} onPageChange={setPage} />
      </div>
      <aside className="appointment-status-rail" aria-label="Appointment status totals">
        <p className="appointment-status-rail-title">Overview</p>
        <div><span>Pending</span><strong>{counts.pending}</strong></div>
        <div><span>Approved</span><strong>{counts.approved}</strong></div>
        <div><span>Declined</span><strong>{counts.declined}</strong></div>
        {counts.archived > 0 && <div><span>Archived</span><strong>{counts.archived}</strong></div>}
      </aside>
      </div>
      </main>
  </div>
)
}

function serviceLabel(booking, servicesById) {
  return booking.serviceName || servicesById[booking.serviceId || booking.service_id]?.name || 'Service not specified'
}

function dentistLabel(booking, dentistsById) {
  return booking.dentistName || dentistsById[booking.dentistId || booking.dentist_id] || 'Assigned dentist'
}

function priceLabel(booking, servicesById) {
  if (booking.billing?.chargedCents != null) return money(booking.billing.chargedCents)
  const price = booking.servicePrice ?? servicesById[booking.serviceId || booking.service_id]?.price
  return price != null && price !== '' && Number.isFinite(Number(price)) ? Number(price) === 0 ? 'Free' : `$${Number(price).toFixed(2)}` : 'Price unavailable'
}

function getInitials(name = '') {
  return String(name).trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'P'
}
