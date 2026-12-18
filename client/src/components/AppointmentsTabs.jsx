import PropTypes from 'prop-types'

export default function AppointmentsTabs({ showArchived, onChange }) {
  return <div className="appointments-tabs" role="tablist" aria-label="Appointment lists">
    <button type="button" role="tab" aria-selected={!showArchived} onClick={() => onChange(false)} className={!showArchived ? 'is-active' : ''}>Appointments</button>
    <button type="button" role="tab" aria-selected={showArchived} onClick={() => onChange(true)} className={showArchived ? 'is-active' : ''}>Archives</button>
  </div>
}

AppointmentsTabs.propTypes = {
  showArchived: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
}
