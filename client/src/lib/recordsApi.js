const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

function friendlyError(response, body) {
  if (!response) return 'We could not reach the clinic server. Check your connection and try again.'
  if (response.status === 401) return 'Your session has expired. Please sign in again.'
  if (response.status === 403) return 'You do not have permission to perform this action.'
  if (response.status === 409) return body.error || 'This item was just changed by someone else. Refresh and try again.'
  if (response.status >= 500) return 'Something went wrong on our side. Please try again in a moment.'
  return body.error || 'We could not complete that request. Please check the details and try again.'
}

async function request(getToken, path, options = {}) {
  let response
  try {
    const token = await getToken()
    response = await fetch(`${API_URL}${path}`, { ...options, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } })
  } catch { throw Object.assign(new Error('We could not reach the clinic server. Check your connection and try again.'), { status: 0 }) }
  const body = await response.json().catch(() => {
    if (response.ok) throw Object.assign(new Error('The server response could not be confirmed.'), { status: 0 })
    return {}
  })
  if (!response.ok) throw Object.assign(new Error(friendlyError(response, body)), { status: response.status })
  return body
}

async function requestBody(getToken, path, body, headers = {}) {
  console.log('[recordsApi] raw request', {
    path,
    method: 'PUT',
    contentType: headers['Content-Type'],
    size: body?.size || body?.byteLength || 0,
  })
  let response
  try { response = await fetch(`${API_URL}${path}`, { method: 'PUT', body, headers: { Authorization: `Bearer ${await getToken()}`, ...headers } }) } catch { throw new Error('We could not reach the clinic server. Check your connection and try again.') }
  const result = await response.json().catch(() => ({}))
  console.log('[recordsApi] raw response', {
    path,
    status: response.status,
    ok: response.ok,
    hasProfilePicture: Boolean(result.profilePicture),
    profilePictureType: result.profilePictureType || '',
  })
  if (!response.ok) throw new Error(friendlyError(response, result))
  return result
}

export const getProfiles = (getToken) => request(getToken, '/api/records/profiles')
export const createProfile = (getToken, profile) => request(getToken, '/api/records/profiles', { method: 'POST', body: JSON.stringify(profile) })
export const updateProfile = (getToken, profile) => request(getToken, `/api/records/profiles/${profile.id}`, { method: 'PUT', body: JSON.stringify(profile) })
export const uploadProfilePicture = (getToken, id, file) => requestBody(getToken, `/api/records/profiles/${id}/profile-picture`, file, { 'Content-Type': file.type })
export const deleteProfilePicture = (getToken, id) => request(getToken, `/api/records/profiles/${id}/profile-picture`, { method: 'DELETE' })
export const getAppointments = (getToken) => request(getToken, '/api/records/appointments')
export const getClinicSettings = (getToken) => request(getToken, '/api/records/settings')
export const updateClinicSettings = (getToken, settings) => request(getToken, '/api/records/settings', { method: 'PUT', body: JSON.stringify(settings) })
export const getAvailability = (getToken, { date, serviceId, dentistId, excludeId }) => request(getToken, `/api/records/availability?${new URLSearchParams({ date, serviceId, dentistId, ...(excludeId ? { excludeId } : {}) })}`)
export const getUsers = (getToken) => request(getToken, '/api/users')
export const getTeam = () => request(async () => null, '/api/services/team')
export const getServices = (getToken) => request(getToken, '/api/services')
export const getPublicServices = () => request(async () => null, '/api/services/catalogue')
export const getServiceDentists = (getToken) => request(getToken, '/api/services/dentists')
export const getServiceUsage = (getToken, id) => request(getToken, `/api/services/${encodeURIComponent(id)}/usage`)
export const transferServiceBookings = (getToken, fromId, targetServiceId) => request(getToken, `/api/services/${encodeURIComponent(fromId)}/transfer`, { method: 'POST', body: JSON.stringify({ targetServiceId }) })
export const createService = (getToken, service) => request(getToken, '/api/services', { method: 'POST', body: JSON.stringify(service) })
export const updateService = (getToken, service) => request(getToken, `/api/services/${service.id}`, { method: 'PUT', body: JSON.stringify(service) })
export const createAppointment = (getToken, appointment) => request(getToken, '/api/records/appointments', { method: 'POST', body: JSON.stringify(appointment) })
export const updateAppointment = (getToken, appointment) => request(getToken, `/api/records/appointments/${appointment.id}`, { method: 'PUT', body: JSON.stringify(appointment) })
export const deleteAppointment = (getToken, id) => request(getToken, `/api/records/appointments/${id}`, { method: 'DELETE' })
export const getRevenue = (getToken, startDate, endDate) => request(getToken, `/api/billing/revenue?${new URLSearchParams({ startDate, endDate })}`)
export const getBilling = (getToken, id) => request(getToken, `/api/billing/appointments/${encodeURIComponent(id)}`)
export const confirmCharge = (getToken, id, body) => request(getToken, `/api/billing/appointments/${encodeURIComponent(id)}/charge`, { method: 'POST', body: JSON.stringify({ ...body, timezoneOffset: new Date().getTimezoneOffset() }) })
export const recordPayment = (getToken, id, body) => request(getToken, `/api/billing/appointments/${encodeURIComponent(id)}/payments`, { method: 'POST', body: JSON.stringify({ timezoneOffset: new Date().getTimezoneOffset(), ...body }) })
export const voidPayment = (getToken, id, paymentId, reason) => request(getToken, `/api/billing/appointments/${encodeURIComponent(id)}/payments/${paymentId}/void`, { method: 'POST', body: JSON.stringify({ reason }) })

export const getPublicClinic = () => request(async () => null, '/api/contact/clinic')
export const sendContactMessage = (body) => request(async () => null, '/api/contact', { method: 'POST', body: JSON.stringify(body) })
export const getEnquiries = (getToken, params = {}, signal) => request(getToken, `/api/contact?${new URLSearchParams(params)}`, { signal })
export const getUnreadEnquiryCount = async (getToken, signal) => {
  try { return await request(getToken, '/api/contact/unread-count', { signal }) }
  catch (error) {
    // Older running servers already provide this count on the paginated inbox.
    if (error.status !== 404 || signal?.aborted) throw error
    const inbox = await getEnquiries(getToken, { tab: 'unread', limit: 1 }, signal)
    return { unread: inbox.counts.unread }
  }
}
export const INQUIRIES_CHANGED_EVENT = 'clinic:inquiries-changed'
function notifyInquiryChange(result) {
  window.dispatchEvent(new Event(INQUIRIES_CHANGED_EVENT))
  return result
}
export const createEnquiry = (getToken, body) => request(getToken, '/api/contact/manual', { method: 'POST', body: JSON.stringify(body) }).then(notifyInquiryChange)
export const updateEnquiry = (getToken, id, changes) => request(getToken, `/api/contact/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(typeof changes === 'string' ? { status: changes } : changes) }).then(notifyInquiryChange)
