export function formatAppointmentDate(value) {
  if (!value) return 'Not set'
  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) return value
  const month = date.toLocaleDateString('en-US', { month: 'short' })
  return `${date.getDate()} ${month}, ${date.getFullYear()}`
}

export function formatAppointmentTime(value, language = 'en-US') {
  if (!value) return 'Time not set'
  const [hours, minutes] = value.split(':').map(Number)
  if (!Number.isInteger(hours) || hours < 0 || hours > 23 || !Number.isInteger(minutes) || minutes < 0 || minutes > 59) return value
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(language, { hour: 'numeric', minute: '2-digit', hour12: true })
}
