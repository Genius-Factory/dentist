import { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useLocale } from '../contexts/LocaleContext'

function TeamCard({ doctor }) {
  const { language, t } = useLocale()
  const services = doctor.services.map(t).join(language === 'ar' ? '، ' : ', ')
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
      <p className="team-slide-services" title={services}>{services}</p>
      {doctor.bio && <details className="team-slide-bio"><summary>Read biography</summary><p>{doctor.bio}</p></details>}
      <div className="team-slide-footer">{doctor.services.length > 0 && <Link to={`/reservation?dentistId=${encodeURIComponent(doctor.id)}`}>Book appointment <ArrowRight size={15}/></Link>}</div>
    </div>
  </article>
}

export default function TeamCarousel({ doctors }) {
  const track = useRef(null)
  const [active, setActive] = useState(0)
  const [itemsPerView, setItemsPerView] = useState(() => window.innerWidth <= 700 ? 1 : window.innerWidth <= 1000 ? 2 : 3)
  const activeIndex = useRef(0)
  activeIndex.current = active
  const moveTo = index => {
    const element = track.current
    const normalized = ((index % doctors.length) + doctors.length) % doctors.length
    const slide = element?.children[normalized]
    if (!slide) return
    setActive(normalized)
    const first = element.children[normalized]
    element.scrollTo({ left: first.offsetLeft, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const syncActive = () => {
    const element = track.current
    let closest = 0
    let distance = Infinity
    Array.from(element.children).forEach((slide, index) => {
      const next = Math.abs(slide.offsetLeft - element.scrollLeft)
      if (next < distance) { distance = next; closest = index }
    })
    setActive(closest)
  }
  useEffect(() => {
    const element = track.current
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      const slide = element.children[activeIndex.current]
      if (slide) element.scrollLeft = slide.offsetLeft
    }) : null
    observer?.observe(element)
    return () => observer?.disconnect()
  }, [itemsPerView])

  useEffect(() => {
    const updateItemsPerView = () => setItemsPerView(window.innerWidth <= 700 ? 1 : window.innerWidth <= 1000 ? 2 : 3)
    window.addEventListener('resize', updateItemsPerView)
    return () => window.removeEventListener('resize', updateItemsPerView)
  }, [])

  useEffect(() => {
    if (doctors.length < 2) return undefined
    const timer = window.setInterval(() => moveTo((activeIndex.current + 1) % doctors.length), 2000)
    return () => window.clearInterval(timer)
  }, [doctors.length])

  return <section className="team-carousel" aria-label="Our dentists" aria-roledescription="carousel">
    <div className="team-carousel-track" ref={track} onScroll={syncActive}>
      {doctors.map((doctor, index) => <div key={doctor.id} className={`team-slide ${index === active ? 'is-current' : ''}`} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${doctors.length}`}><TeamCard doctor={doctor}/></div>)}
    </div>
    <div className="team-carousel-controls">
      <button type="button" aria-label="Previous dentist" onClick={() => moveTo((active - 1 + doctors.length) % doctors.length)}><ArrowLeft size={18}/></button>
      <p aria-live="polite" aria-atomic="true"><strong>{active + 1}</strong> / {doctors.length}</p>
      <button type="button" aria-label="Next dentist" onClick={() => moveTo((active + 1) % doctors.length)}><ArrowRight size={18}/></button>
    </div>
    {doctors.length > 1 && <p className="team-carousel-hint">Swipe or use the arrows to meet our team</p>}
  </section>
}

const doctorType = PropTypes.shape({ id: PropTypes.string.isRequired, name: PropTypes.string.isRequired, services: PropTypes.arrayOf(PropTypes.string).isRequired, specialty: PropTypes.string, yearsOfExperience: PropTypes.number, bio: PropTypes.string, profileImageUrl: PropTypes.string })
TeamCard.propTypes = { doctor: doctorType.isRequired }
TeamCarousel.propTypes = { doctors: PropTypes.arrayOf(doctorType).isRequired }
