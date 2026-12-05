/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth, useUser } from '@clerk/clerk-react'
import toast from 'react-hot-toast'
import { getFullName, profileToBookingFields } from '../lib/patientProfiles'
import { createAppointment, getAppointments, getAvailability, getClinicSettings, getProfiles, getServices, updateAppointment } from '../lib/recordsApi'
import { isSecretaryRole } from '../lib/bookings'
import DatabaseLoading from '../components/DatabaseLoading'
import { formatPrice } from '../components/ServicesManager'
import { BriefcaseMedical, CalendarDays, ChevronLeft, ChevronRight, Clock3, ExternalLink, Stethoscope, UserRound, X } from 'lucide-react'

const blank = { profileId: '', serviceId: '', dentistId: '', name: '', dateOfBirth: '', guardianContact: '', medicalIssue: '', emergencyLevel: 'low', duration: 30, date: '', time: '' }
const steps = ['Service', 'Dentist', 'Date & Time', 'Patient Details', 'Confirm']

export default function ReservationPage() {
  const { user, isLoaded } = useUser(); const { getToken } = useAuth(); const navigate = useNavigate(); const [params] = useSearchParams(); const editId = params.get('edit')
  const requestedDentistId = params.get('dentistId')
  const requestedServiceId = params.get('serviceId')
  const initializedServiceId = useRef(null)
  const signInUrl = `/sign-in?redirect_url=${encodeURIComponent(`/reservation${params.size ? `?${params.toString()}` : ''}`)}`
  const [form, setForm] = useState(blank); const [services, setServices] = useState([]); const [profiles, setProfiles] = useState([]); const [availableTimes, setAvailableTimes] = useState([]); const [availabilityLoading, setAvailabilityLoading] = useState(false); const [availabilityReason, setAvailabilityReason] = useState(''); const [clinicSettings, setClinicSettings] = useState(null); const [step, setStep] = useState(1); const [loading, setLoading] = useState(true); const [error, setError] = useState('')
  const [profileDoctor, setProfileDoctor] = useState(null)
  const [visibleMonth, setVisibleMonth] = useState(() => { const today = new Date(); return new Date(today.getFullYear(), today.getMonth(), 1) })
  const service = useMemo(() => services.find((item) => item.id === form.serviceId), [services, form.serviceId])
  const bookableServices = services.filter(item => !requestedDentistId || item.dentists.some(d => d.id === requestedDentistId))
  const dentist = service?.dentists.find((item) => item.id === form.dentistId)
  const role = user?.publicMetadata?.role || 'client'
  const calendarCells = useMemo(() => {
    const year = visibleMonth.getFullYear()
    const month = visibleMonth.getMonth()
    const offset = new Date(year, month, 1).getDay()
    const count = new Date(year, month + 1, 0).getDate()
    return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, index) => new Date(year, month, index + 1))]
  }, [visibleMonth])
  const workingDays = clinicSettings?.workingDays || [1, 2, 3, 4, 5]
  const daysOff = clinicSettings?.daysOff || []
  const set = (key, value) => setForm((previous) => ({ ...previous, [key]: value }))
  const load = async () => { setLoading(true); setError(''); try { const settingsRequest = typeof getClinicSettings === 'function' ? getClinicSettings(getToken) : Promise.resolve(null); const [serviceItems, profileItems, settings] = await Promise.all([getServices(getToken), getProfiles(getToken), settingsRequest]); setServices(serviceItems.filter((item) => item.status === 'active')); setProfiles(profileItems); setClinicSettings(settings) } catch (e) { setError(e.message || 'Unable to load booking options.') } finally { setLoading(false) } }
  useEffect(() => { if (isLoaded && user) load() }, [getToken, isLoaded, user])
  useEffect(() => {
    if (loading || error || !user || editId || !requestedServiceId || initializedServiceId.current === requestedServiceId) return
    initializedServiceId.current = requestedServiceId
    const requestedService = services.find((item) => item.id === requestedServiceId)
    if (!requestedService) return
    setForm((previous) => ({ ...previous, serviceId: requestedService.id, dentistId: '', date: '', time: '', duration: requestedService.duration }))
    setStep(2)
  }, [loading, error, user, editId, requestedServiceId, services])
  useEffect(() => { if (!editId || !user) return; getAppointments(getToken).then((items) => { const booking = items.find((item) => item.id === editId && item.userId === user.id); if (booking) setForm({ ...blank, ...booking }) }).catch(() => setError('Unable to load this appointment.')) }, [editId, getToken, user])
  useEffect(() => {
    if (!form.date) return
    const [year, month] = form.date.split('-').map(Number)
    if (year && month) setVisibleMonth(new Date(year, month - 1, 1))
  }, [form.date])
  useEffect(() => {
    if (!form.date || !form.serviceId || !form.dentistId) { setAvailableTimes([]); setAvailabilityReason(''); return }
    let active = true; setAvailabilityLoading(true)
    getAvailability(getToken, { date: form.date, serviceId: form.serviceId, dentistId: form.dentistId, excludeId: editId }).then((result) => {
      if (!active) return
      setAvailableTimes(result.availableTimes); setAvailabilityReason(result.unavailableReason || ''); setClinicSettings(result.settings)
      if (form.time && !result.availableTimes.includes(form.time)) set('time', '')
    }).catch((requestError) => { if (active) { setAvailableTimes([]); setAvailabilityReason('Unable to check availability.'); toast.error(requestError.message || 'Unable to check availability.') } }).finally(() => active && setAvailabilityLoading(false))
    return () => { active = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.date, form.serviceId, form.dentistId, editId, getToken])
  useEffect(() => { if (profiles.length === 1 && !form.profileId) selectProfile(profiles[0].id) }, [profiles, form.profileId])
  useEffect(() => {
    if (!profileDoctor) return undefined
    const closeOnEscape = event => { if (event.key === 'Escape') setProfileDoctor(null) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [profileDoctor])
  const advance = () => {
    if (step === 1 && !service) return toast.error('Select a service first.')
    if (step === 2 && !dentist) return toast.error('Select a dentist.')
    if (step === 3 && (!form.date || !form.time || !availableTimes.includes(form.time) || new Date(`${form.date}T${form.time}`).getTime() <= Date.now())) return toast.error('Choose an available future appointment time.')
    if (step === 4 && (!form.profileId || form.medicalIssue.trim().length < 10)) return toast.error('Choose a client profile and describe the reason for the visit.')
    setStep((value) => Math.min(5, value + 1))
  }
  const selectService = (item) => { setForm((previous) => ({ ...previous, serviceId: item.id, dentistId: item.dentists.some(d => d.id === requestedDentistId) ? requestedDentistId : '', date: '', time: '', duration: item.duration })); setStep(2) }
  const selectProfile = (id) => { const profile = profiles.find((item) => item.id === id); setForm((previous) => ({ ...previous, ...(profile ? profileToBookingFields(profile) : { profileId: '', name: '', dateOfBirth: '' }) })) }
  const submit = async () => { try { const booking = { ...form, id: editId || crypto.randomUUID(), duration: service.duration, status: isSecretaryRole(role) ? 'approved' : 'pending', requestedByRole: role }; if (editId) await updateAppointment(getToken, booking); else await createAppointment(getToken, booking); navigate('/appointments') } catch (e) { toast.error(e.message || 'Unable to save appointment.'); if (/unavailable|cannot be booked/i.test(e.message)) { await load(); setStep(1) } } }
  if (!isLoaded || (user && loading)) return <div className="mx-auto max-w-2xl rounded-2xl bg-white p-6 shadow-sm"><DatabaseLoading label="Loading booking options..." className="py-0" /></div>
  if (!user) return <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 text-center shadow-sm"><h1 className="text-2xl font-semibold">Sign in to book an appointment</h1><Link to={signInUrl} className="mt-5 inline-block rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white">Sign In</Link></div>
  if (error) return <div className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">{error}<button onClick={load} className="ml-3 font-semibold underline">Retry</button></div>
  return <div className="mx-auto w-full max-w-5xl px-2 py-4 sm:px-6 sm:py-8"><h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">{editId ? 'Edit Appointment' : 'Book an Appointment'}</h1><p className="mt-2 text-slate-600">Choose a service, its dentist, and a time that works for you.</p>
    <ol className="my-6 flex flex-wrap gap-y-2 pb-2">{steps.map((label, index) => <li key={label} className="flex shrink-0 items-center text-xs sm:text-sm"><span className={`flex h-7 w-7 items-center justify-center rounded-full font-semibold ${step >= index + 1 ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-500'}`}>{index + 1}</span><span className="ml-1.5 mr-3 whitespace-nowrap text-slate-600">{label}</span>{index < 4 && <span className="mr-3 h-px w-5 bg-slate-200" />}</li>)}</ol>
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8">
      {step === 1 && <div><h2 className="text-xl font-semibold">Select a service</h2><p className="mt-1 text-sm text-slate-500">Only currently active services can be booked.</p>{bookableServices.length === 0 ? <p className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">There are no active services available right now.</p> : <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{bookableServices.map((item) => <article key={item.id} className="flex flex-col rounded-2xl border border-slate-200 p-5"><h3 className="font-semibold">{item.name}</h3><p className="mt-2 flex-1 text-sm text-slate-500">{item.description}</p><div className="mt-4 flex justify-between text-sm"><span>{item.duration} min</span><strong>{formatPrice(item.price)}</strong></div><button onClick={() => selectService(item)} className="mt-5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">Select</button></article>)}</div>}</div>}
      {step === 2 && <div>
        <h2 className="text-xl font-semibold">Choose a dentist</h2>
        <p className="mt-1 text-sm text-slate-500">{service.name} Â· {service.duration} minutes</p>
        {service.dentists.length ? <div className="mt-5 grid gap-3">
          {service.dentists.map((item) => <article key={item.id} className={`flex items-center gap-2.5 rounded-2xl border p-2 transition sm:gap-3 sm:px-3 ${dentist?.id === item.id ? 'border-blue-600 bg-blue-50/80 shadow-sm' : 'border-slate-200 bg-white hover:border-blue-300'}`}>
            <button type="button" onClick={() => set('dentistId', item.id)} aria-pressed={dentist?.id === item.id} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-50 text-blue-600">{item.profileImageUrl ? <img src={item.profileImageUrl} alt="" className="h-full w-full object-cover" /> : <UserRound size={23} />}</span>
              <span className="min-w-0"><strong className="block truncate text-sm font-semibold text-slate-900">{item.name}</strong><span className="mt-0.5 block text-xs text-slate-500">{item.specialty || 'General Dentist'} <span aria-hidden="true">â€¢</span> {item.yearsOfExperience === 0 ? 'Trainee' : Number.isFinite(Number(item.yearsOfExperience)) ? `${item.yearsOfExperience} ${item.yearsOfExperience === 1 ? 'year' : 'years'} of experience` : 'Experience not listed'}</span></span>
            </button>
            <button type="button" onClick={() => setProfileDoctor(item)} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-2.5 py-2 text-xs font-medium text-blue-700 transition hover:bg-blue-50 sm:px-3">View profile <ExternalLink size={14}/></button>
            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${dentist?.id === item.id ? 'border-blue-600' : 'border-slate-300'}`} aria-hidden="true">{dentist?.id === item.id && <span className="h-2.5 w-2.5 rounded-full bg-blue-600"/>}</span>
          </article>)}
        </div> : <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">This service does not have an assigned dentist yet. Please choose another service.</p>}
      </div>}
      {step === 3 && <div className="max-w-xl">
        <h2 className="text-xl font-semibold">Date &amp; Time</h2>
        <div className="mt-5 rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-sm font-semibold text-slate-900">Choose a date</p><p className="mt-1 text-xs text-slate-500">Closed days are grayed out.</p></div>
            <div className="flex items-center gap-3"><button type="button" aria-label="Previous month" disabled={visibleMonth.getFullYear() === new Date().getFullYear() && visibleMonth.getMonth() <= new Date().getMonth()} onClick={() => setVisibleMonth(month => new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 text-slate-600 disabled:opacity-35"><ChevronLeft size={17}/></button><strong className="min-w-28 text-center text-sm text-slate-800">{visibleMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong><button type="button" aria-label="Next month" onClick={() => setVisibleMonth(month => new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="grid h-8 w-8 place-items-center rounded-full border border-slate-200 text-slate-600"><ChevronRight size={17}/></button></div>
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1 text-center">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <span key={day} className="py-2 text-[11px] font-semibold text-slate-500">{day}</span>)}{calendarCells.map((date, index) => {
            if (!date) return <span key={`empty-${index}`} />
            const value = dateKey(date)
            const closed = !workingDays.includes(date.getDay()) || daysOff.includes(value)
            const disabled = closed || value < dateKey(new Date())
            const selected = form.date === value
            return <button key={value} type="button" disabled={disabled} aria-pressed={selected} aria-label={`${date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}${closed ? ', clinic closed' : ''}`} title={closed ? 'Clinic closed' : undefined} onClick={() => setForm(previous => ({ ...previous, date: value, time: '' }))} className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm transition ${selected ? 'bg-blue-600 font-semibold text-white shadow-sm' : disabled ? 'cursor-not-allowed text-slate-300 line-through' : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'}`}>{date.getDate()}</button>
          })}</div>
          <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><CalendarDays size={14}/>{form.date ? new Date(`${form.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) : 'Select an available day'}</p>
        </div>
        <div className="mt-4 max-w-sm"><label className="grid gap-1.5 text-sm font-medium">Time<select value={form.time} disabled={!form.date || availabilityLoading || !availableTimes.length} onChange={(e) => set('time', e.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 disabled:bg-slate-100"><option value="">{availabilityLoading ? 'Checking availability...' : availableTimes.length ? 'Choose a time' : 'Select a date first'}</option>{availableTimes.map((time) => <option key={time}>{time}</option>)}</select></label><p className="mt-3 flex items-start gap-2 text-sm text-slate-500">{clinicSettings && <><Clock3 size={15} className="mt-0.5 shrink-0"/><span>Clinic hours: {clinicSettings.openingTime} to {clinicSettings.closingTime}. Booked time ranges are excluded.</span></>}</p>{form.date && !availabilityLoading && !availableTimes.length && availabilityReason && <p className="mt-2 text-sm font-medium text-amber-700">{availabilityReason}</p>}</div>
      </div>}
      {step === 4 && <div className="max-w-xl"><h2 className="text-xl font-semibold">Client Details</h2><div className="mt-5 space-y-4"><label className="grid gap-1 text-sm font-medium">Client profile<select value={form.profileId} onChange={(e) => selectProfile(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-3"><option value="">Select a saved profile</option>{profiles.map((item) => <option key={item.id} value={item.id}>{getFullName(item)}</option>)}</select></label>{profiles.length === 1 && <p className="text-sm text-slate-500">Your only saved profile was selected automatically.</p>}{profiles.length === 0 && <p className="text-sm text-amber-700">Create a <Link to="/patients/create" className="font-semibold underline">client profile</Link> before booking.</p>}<label className="grid gap-1 text-sm font-medium">Reason for visit<textarea value={form.medicalIssue} onChange={(e) => set('medicalIssue', e.target.value)} minLength="10" rows="4" className="rounded-xl border border-slate-200 px-3 py-3" placeholder="Describe symptoms or the reason for your visit" /></label></div></div>}
      {step === 5 && <div><h2 className="text-xl font-semibold">Confirm appointment</h2><dl className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-5 text-sm sm:grid-cols-2"><Item label="Service" value={service.name} /><Item label="Price" value={formatPrice(service.price)} /><Item label="Dentist" value={dentist.name} /><Item label="Date & time" value={`${form.date} at ${form.time}`} /><Item label="Patient" value={form.name} /><Item label="Reason" value={form.medicalIssue} /></dl></div>}
      <div className="mt-8 flex justify-between gap-3">{step > 1 ? <button onClick={() => setStep((value) => value - 1)} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold">Back</button> : <span />}{step < 5 ? <button onClick={advance} disabled={step === 1 && !bookableServices.length} className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">Continue</button> : <button onClick={submit} className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">Confirm booking</button>}</div>
    </section>{profileDoctor && <DentistProfileDialog doctor={profileDoctor} services={services.filter(item => item.dentists?.some(d => d.id === profileDoctor.id || d.doctor_id === profileDoctor.doctor_id)).map(item => item.name)} onClose={() => setProfileDoctor(null)} onSelect={() => { set('dentistId', profileDoctor.id); setProfileDoctor(null) }} />}</div>
}
function Item({ label, value }) { return <div><dt className="text-slate-500">{label}</dt><dd className="mt-1 font-medium text-slate-900">{value}</dd></div> }

function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function DentistProfileDialog({ doctor, services, onClose, onSelect }) {
  const initials = doctor.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-4" role="presentation" onMouseDown={onClose}>
    <section className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="dentist-profile-title" onMouseDown={event => event.stopPropagation()}>
      <button type="button" onClick={onClose} aria-label="Close dentist profile" className="absolute right-4 top-4 z-10 rounded-full border border-slate-200 bg-white p-2 text-slate-600 shadow-sm hover:bg-slate-50"><X size={18}/></button>
      <div className="bg-gradient-to-br from-blue-50 via-sky-50 to-indigo-100 px-6 pb-5 pt-8 sm:px-8"><div className="flex items-center gap-4">
        {doctor.profileImageUrl ? <img src={doctor.profileImageUrl} alt={doctor.name} className="h-20 w-20 rounded-full border-4 border-white object-cover shadow-md"/> : <div className="grid h-20 w-20 place-items-center rounded-full border-4 border-white bg-white/75 text-2xl font-bold text-blue-700 shadow-md" aria-hidden="true">{initials}</div>}
        <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-600">Dentist profile</p><h2 id="dentist-profile-title" className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{doctor.name}</h2></div>
      </div></div>
      <div className="space-y-5 p-6 sm:p-8">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4"><Stethoscope size={19} className="shrink-0 text-blue-600"/><div><p className="text-xs text-slate-500">Specialty</p><p className="mt-0.5 text-sm font-semibold text-slate-900">{doctor.specialty || 'Dentist'}</p></div></div>
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4"><BriefcaseMedical size={19} className="shrink-0 text-blue-600"/><div><p className="text-xs text-slate-500">Experience</p><p className="mt-0.5 text-sm font-semibold text-slate-900">{doctor.yearsOfExperience === 0 ? 'Trainee' : doctor.yearsOfExperience ? `${doctor.yearsOfExperience} ${doctor.yearsOfExperience === 1 ? 'year' : 'years'}` : 'Experienced professional'}</p></div></div>
        </div>
        {doctor.bio && <div><h3 className="text-sm font-semibold text-slate-900">About</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{doctor.bio}</p></div>}
        {services.length > 0 && <div><h3 className="text-sm font-semibold text-slate-900">Services</h3><div className="mt-2 flex flex-wrap gap-2">{services.map(name => <span key={name} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700">{name}</span>)}</div></div>}
        <button type="button" onClick={onSelect} className="w-full rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">Select {doctor.name}</button>
      </div>
    </section>
  </div>
}
