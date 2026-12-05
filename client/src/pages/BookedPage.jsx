import { useEffect, useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth, useUser } from '@clerk/clerk-react'
import { CalendarDays, Clock3, ClipboardList, Pencil, Trash2, UserRound } from 'lucide-react'
import {
  getBookingStatus,
  getStatusClasses,
  getStatusLabel,
  isArchivedBooking,
  isBookingEditable,
  isSecretaryRole,
} from '../lib/bookings'
import { deleteAppointment, getAppointments, getServices } from '../lib/recordsApi'
import AppointmentsLoading from '../components/AppointmentsLoading'
import AppointmentsTabs from '../components/AppointmentsTabs'
import PaginationControls from '../components/PaginationControls'
import SecretaryAppointmentsPage from './SecretaryAppointmentsPage'

function formatCountdown(editableUntil) {
  const remaining = new Date(editableUntil).getTime() - Date.now()

  if (remaining <= 0) {
    return 'Expired'
  }

  const hours = Math.floor(remaining / (1000 * 60 * 60))
  const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60))
  const seconds = Math.floor((remaining % (1000 * 60)) / 1000)

  return `${hours}h ${minutes}m ${seconds}s`
}

export default function BookedPage() {
  const { user, isLoaded } = useUser()

  if (isLoaded && user && isSecretaryRole(user.publicMetadata?.role)) {
    return <SecretaryAppointmentsPage />
  }

  return <ClientBookedPage />
}

function ClientBookedPage() {
  const navigate = useNavigate()
  const { user, isLoaded } = useUser()
  const { getToken } = useAuth()
  const [bookings, setBookings] = useState([])
  const [servicesById, setServicesById] = useState({})
  const [dentistsById, setDentistsById] = useState({})
  const [now, setNow] = useState(Date.now())
  const [showArchived, setShowArchived] = useState(false)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const pageSize = 6

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!isLoaded || !user) return
    setLoading(true)
    Promise.allSettled([getAppointments(getToken), getServices(getToken)])
      .then(([appointmentsResult, servicesResult]) => {
        if (appointmentsResult.status === 'fulfilled') setBookings(appointmentsResult.value.filter((booking) => booking.userId === user.id))
        else console.error(appointmentsResult.reason)
        if (servicesResult.status === 'fulfilled') {
          setServicesById(Object.fromEntries(servicesResult.value.map((service) => [service.id, service])))
          setDentistsById(Object.fromEntries(servicesResult.value.flatMap((service) => (service.dentists || []).map((dentist) => [dentist.id, dentist.name]))))
        }
        else console.error(servicesResult.reason)
      })
      .finally(() => setLoading(false))
  }, [getToken, isLoaded, user])

  const cancelBooking = async (id) => {
    await deleteAppointment(getToken, id)
    setBookings((items) => items.filter((booking) => booking.id !== id))
  }

  const activeBookings = useMemo(
    () => bookings.filter((booking) => !isArchivedBooking(booking, now)),
    [bookings, now],
  )
  const archivedBookings = useMemo(
    () => bookings.filter((booking) => isArchivedBooking(booking, now)),
    [bookings, now],
  )
  const visibleBookings = showArchived ? archivedBookings : activeBookings
  const pageCount = Math.ceil(visibleBookings.length / pageSize)
  const pageBookings = visibleBookings.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => { setPage(1) }, [showArchived])
  useEffect(() => { if (pageCount && page > pageCount) setPage(pageCount) }, [page, pageCount])

  if (!isLoaded || (user && loading)) {
    return (
      <div className="min-h-full px-4 py-8">
        <AppointmentsLoading />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-full">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Sign in to view appointments</h1>
        <p className="mt-2 text-slate-600">Your booked appointments are connected to your account.</p>
        <Link
          to="/sign-in?redirect_url=/appointments"
          className="mt-6 inline-flex rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          Sign In
        </Link>
      </div>
      </div>
    )
  }

  return (
    <div className="min-h-full">
      <main className="appointments-page mx-auto my-5 flex max-w-6xl flex-col gap-6 px-4 py-6 sm:my-8 sm:gap-8 sm:px-7 sm:py-8">
      <div className="appointments-page-heading flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="appointments-eyebrow">YOUR CARE</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900 sm:text-4xl">
            {showArchived ? 'Appointment Archives' : 'Booked Appointments'}
          </h1>
          <p className="mt-2 text-slate-600">
            {showArchived
              ? 'Review declined appointments and approved appointments whose date has already passed.'
              : 'Track approval status. Pending requests can be edited or canceled during their 24-hour window.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/reservation"
            className="appointments-new-button inline-flex whitespace-nowrap rounded-full px-6 py-3 text-sm font-semibold text-white transition"
          >
            + New Appointment
          </Link>
        </div>
      </div>
      <AppointmentsTabs showArchived={showArchived} onChange={setShowArchived} />

      {visibleBookings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-semibold text-slate-900">
            {showArchived ? 'No archived appointments' : 'No active appointments'}
          </h2>
          <p className="mt-2 text-slate-600">
            {showArchived
              ? 'Declined appointments and past approved appointments will show here.'
              : 'Once you send a reservation, it will show here.'}
          </p>
        </div>
      ) : showArchived ? (
        <div className="space-y-3">
          {pageBookings.map((booking) => {
            const status = getBookingStatus(booking)

            return (
              <article key={booking.id} className="appointments-item rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 text-left">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <h2 className="text-base font-semibold text-slate-900">{booking.name}</h2>
                      <p className="text-sm text-slate-500">{booking.date}</p>
                    </div>
                    <div className="mt-1 space-y-1 text-sm text-slate-600">
                      <p className="truncate"><span className="font-medium text-slate-700">Service:</span> {serviceLabel(booking, servicesById)}</p>
                      <p><span className="font-medium text-slate-700">Dentist:</span> {dentistLabel(booking, dentistsById)}</p>
                      <p><span className="font-medium text-slate-700">Price:</span> {priceLabel(booking, servicesById)}</p>
                    </div>
                  </div>
                  <span className={`w-fit rounded-full border px-3 py-1 text-xs font-semibold ${getStatusClasses(status)}`}>
                    {getStatusLabel(status)}
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {pageBookings.map((booking) => {
            const status = getBookingStatus(booking)
            const canEdit = isBookingEditable(booking, now)

            return (
              <article key={booking.id} className="appointments-item appointment-booking-card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                <div className="appointment-booking-heading">
                  <span className="appointment-patient-avatar" aria-hidden="true">{initials(booking.name || 'Patient')}</span>
                  <div className="min-w-0 flex-1"><h2 className="truncate text-lg font-semibold text-slate-900">{booking.name || 'Patient'}</h2><p className="mt-1 inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{serviceLabel(booking, servicesById)}</p></div>
                  <div className={`appointment-status-box ${status === 'pending' ? 'is-pending' : 'is-confirmed'}`}><p>{status === 'pending' ? 'Editable window' : 'Appointment status'}</p><strong>{status === 'pending' ? formatCountdown(booking.editableUntil) : getStatusLabel(status)}</strong></div>
                </div>
                <div className="appointment-booking-facts">
                  <AppointmentFact icon={CalendarDays} label="Date" value={formatAppointmentDate(booking.date)} />
                  <AppointmentFact icon={Clock3} label="Time" value={formatAppointmentTime(booking.time)} />
                  <AppointmentFact icon={Clock3} label="Duration" value={`${booking.duration} minutes`} />
                  <AppointmentFact icon={ClipboardList} label="Issue" value={booking.medicalIssue || 'Not provided'} />
                  <AppointmentFact icon={UserRound} label="Dentist" value={dentistLabel(booking, dentistsById)} />
                  <AppointmentFact icon={CalendarDays} label="Price" value={priceLabel(booking, servicesById)} />
                </div>

                <div className="appointment-booking-actions">
                  {status !== 'approved' && <button
                    type="button"
                    onClick={() => navigate(`/reservation?edit=${booking.id}`)}
                    disabled={!canEdit}
                    className="appointment-edit-button rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Pencil size={15}/> Edit appointment
                  </button>}
                  {booking.profileId && (
                    <button
                      type="button"
                      onClick={() => navigate(`/patients/${booking.profileId}`)}
                      className="rounded-xl border border-sky-200 px-4 py-2.5 text-sm font-semibold text-sky-700 transition hover:bg-sky-50"
                    >
                      Patient Details
                    </button>
                  )}
                  {status !== 'approved' && <button
                    type="button"
                    onClick={() => cancelBooking(booking.id)}
                    disabled={!canEdit}
                    className="appointment-cancel-button rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 size={15}/> Cancel appointment
                  </button>}
                </div>
              </article>
            )
          })}
        </div>
      )}
      <PaginationControls page={page} pageCount={pageCount} total={visibleBookings.length} pageSize={pageSize} onPageChange={setPage} />
      {!showArchived && (
        <div className="rounded-2xl border border-sky-100 bg-sky-50/80 p-4 text-sm text-sky-800">
          Approved appointments whose date has passed and declined appointments will be hidden in the Archives tab.
        </div>
      )}
      </main>
    </div>
  )
}

function serviceLabel(booking, servicesById) {
  return booking.serviceName || servicesById[booking.serviceId || booking.service_id]?.name || 'Service unavailable'
}

function dentistLabel(booking, dentistsById) {
  return booking.dentistName || dentistsById[booking.dentistId || booking.dentist_id] || 'Assigned dentist'
}

function priceLabel(booking, servicesById) {
  const price = booking.servicePrice ?? servicesById[booking.serviceId || booking.service_id]?.price
  return Number.isFinite(Number(price)) ? Number(price) === 0 ? 'Free' : `$${Number(price).toFixed(2)}` : 'Price unavailable'
}

function initials(name) { return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() }
function formatAppointmentDate(value) { const date = new Date(`${value}T12:00:00`); return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) }
function formatAppointmentTime(value) { if (!value) return 'Time not set'; const [hours, minutes] = value.split(':').map(Number); return Number.isNaN(hours) ? value : new Date(2000, 0, 1, hours, minutes || 0).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) }

function AppointmentFact({ icon: Icon, label, value }) {
  return <div className="appointment-fact"><span><Icon size={17}/></span><div><p>{label}</p><strong title={value}>{value}</strong></div></div>
}
AppointmentFact.propTypes = { icon: PropTypes.elementType.isRequired, label: PropTypes.string.isRequired, value: PropTypes.string.isRequired }
