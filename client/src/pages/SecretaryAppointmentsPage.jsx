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
import { money } from '../lib/finance'

function sortByAppointmentDate(bookings) {
  return [...bookings].sort((a, b) => {
    const aTime = new Date(`${a.date}T${a.time || '00:00'}`).getTime()
    const bTime = new Date(`${b.date}T${b.time || '00:00'}`).getTime()
    return aTime - bTime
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
  const visibleBookings = showArchived ? archivedBookings : activeBookings
  const pageSize = 6
  const pageCount = Math.ceil(visibleBookings.length / pageSize)
  const pageBookings = visibleBookings.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => { setPage(1) }, [showArchived])
  useEffect(() => { if (pageCount && page > pageCount) setPage(pageCount) }, [page, pageCount])

  const counts = useMemo(
    () =>
      activeBookings.reduce(
        (totals, booking) => {
          totals[getBookingStatus(booking)] += 1
          return totals
        },
        { pending: 0, approved: 0, declined: 0 },
      ),
    [activeBookings],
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

      <div className="appointments-staff-content">
      <div className="appointments-staff-list">
      {visibleBookings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-semibold text-slate-900">
            {showArchived ? 'No archived appointments' : 'No active appointments'}
          </h2>
          <p className="mt-2 text-slate-600">
            {showArchived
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
                    <p className="mt-1 text-sm text-slate-500">{booking.date}{booking.time && ` Ã‚Â· ${booking.time}`}</p>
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
                    <div><p>{status === 'approved' ? 'Appointment approved' : status === 'declined' ? 'Request declined' : 'Needs your review'}</p><strong>{booking.date}{booking.time ? ` · ${booking.time}` : ''}</strong></div>
                  </div>
                </div>

                <div className="staff-appointment-facts">
                  <div><span><CalendarDays size={18}/></span><p>Date<strong>{booking.date || 'Not set'}</strong></p></div>
                  <div><span><Clock3 size={18}/></span><p>Time & duration<strong>{booking.time || 'Not set'}{booking.duration ? ` · ${booking.duration} min` : ''}</strong></p></div>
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
      {!showArchived && <aside className="appointment-status-rail" aria-label="Appointment status totals">
        <p className="appointment-status-rail-title">Overview</p>
        <div><span>Pending</span><strong>{counts.pending}</strong></div>
        <div><span>Approved</span><strong>{counts.approved}</strong></div>
        <div><span>Declined</span><strong>{counts.declined}</strong></div>
      </aside>}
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
