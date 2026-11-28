import { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'

function TeamCard({ doctor }) {
  const [failedPhoto, setFailedPhoto] = useState(false)
  const initials = doctor.name.replace(/^Dr\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return <article className="team-slide-card" aria-label={`${doctor.name} profile`}>
    <div className="team-slide-photo">
      {doctor.profileImageUrl && !failedPhoto
        ? <img src={doctor.profileImageUrl} alt={doctor.name} loading="lazy" onError={() => setFailedPhoto(true)}/>
        : <div className="team-photo-fallback" role="img" aria-label={`${doctor.name} profile photo`}><span>{initials || 'DR'}</span></div>}
    </div>
    <div className="team-slide-copy">
      <h3>{doctor.name}</h3>
      <p className="team-slide-specialty">{doctor.specialty || 'Dentist'}</p>
      <p className="team-slide-experience">{doctor.yearsOfExperience === 0 ? 'Trainee' : doctor.yearsOfExperience > 0 ? `${doctor.yearsOfExperience} ${doctor.yearsOfExperience === 1 ? 'year' : 'years'} of experience` : 'Meet your care team'}</p>
      <p className="team-slide-services" title={doctor.services.join(', ')}>{doctor.services.join(', ')}</p>
      {doctor.bio && <details className="team-slide-bio"><summary>Read biography</summary><p>{doctor.bio}</p></details>}
      <div className="team-slide-footer">{doctor.services.length > 0 && <Link to={`/reservation?dentistId=${encodeURIComponent(doctor.id)}`}>Book appointment <ArrowRight size={15}/></Link>}</div>
    </div>
  </article>
}

export default function TeamCarousel({ doctors }) {
  const track = useRef(null)
  const [active, setActive] = useState(0)
  const activeIndex = useRef(0)
  activeIndex.current = active
  const moveTo = index => {
    const element = track.current
    const slide = element?.children[index]
    if (!slide) return
    setActive(index)
    element.scrollTo({ left: slide.offsetLeft - (element.clientWidth - slide.offsetWidth) / 2, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const syncActive = () => {
    const element = track.current
    const center = element.scrollLeft + element.clientWidth / 2
    let closest = 0
    let distance = Infinity
    Array.from(element.children).forEach((slide, index) => {
      const next = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - center)
      if (next < distance) { distance = next; closest = index }
    })
    setActive(closest)
  }
  useEffect(() => {
    const element = track.current
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      const slide = element.children[activeIndex.current]
      if (slide) element.scrollLeft = slide.offsetLeft - (element.clientWidth - slide.offsetWidth) / 2
    }) : null
    observer?.observe(element)
    return () => observer?.disconnect()
  }, [])

  return <section className="team-carousel" aria-label="Our dentists" aria-roledescription="carousel">
    <div className="team-carousel-track" ref={track} onScroll={syncActive}>
      {doctors.map((doctor, index) => <div key={doctor.id} className={`team-slide ${index === active ? 'is-current' : ''}`} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${doctors.length}`}><TeamCard doctor={doctor}/></div>)}
    </div>
    <div className="team-carousel-controls">
      <button type="button" aria-label="Previous dentist" disabled={active === 0} onClick={() => moveTo(active - 1)}><ArrowLeft size={18}/></button>
      <p aria-live="polite" aria-atomic="true"><strong>{active + 1}</strong> / {doctors.length}</p>
      <button type="button" aria-label="Next dentist" disabled={active === doctors.length - 1} onClick={() => moveTo(active + 1)}><ArrowRight size={18}/></button>
    </div>
    {doctors.length > 1 && <p className="team-carousel-hint">Swipe or use the arrows to meet our team</p>}
  </section>
}

const doctorType = PropTypes.shape({ id: PropTypes.string.isRequired, name: PropTypes.string.isRequired, services: PropTypes.arrayOf(PropTypes.string).isRequired, specialty: PropTypes.string, yearsOfExperience: PropTypes.number, bio: PropTypes.string, profileImageUrl: PropTypes.string })
TeamCard.propTypes = { doctor: doctorType.isRequired }
TeamCarousel.propTypes = { doctors: PropTypes.arrayOf(doctorType).isRequired }
