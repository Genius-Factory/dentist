import { useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import ServiceCard from './ServiceCard'

export default function ServiceCarousel({ services, onLearnMore, placeholderImage, className = '' }) {
  const track = useRef(null)
  const [active, setActive] = useState(0)

  const moveTo = (index) => {
    const element = track.current
    const slide = element.children[index]
    if (!slide) return
    setActive(index)
    element.scrollTo({
      left: slide.offsetLeft,
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }

  const syncActive = () => {
    const element = track.current
    const slides = Array.from(element.children)
    const closest = slides.reduce((best, slide, index) => (
      Math.abs(slide.offsetLeft - element.scrollLeft) < Math.abs(slides[best].offsetLeft - element.scrollLeft) ? index : best
    ), 0)
    setActive(closest)
  }

  return <div className={`services-carousel ${className}`}>
    <div className="service-card-grid" ref={track} onScroll={syncActive}>
      {services.map((service) => <div className="service-slide" key={service.id}>
        <ServiceCard service={service} onLearnMore={onLearnMore} placeholderImage={placeholderImage} />
      </div>)}
    </div>
    {services.length > 1 && <div className="services-carousel-navigation">
      <div className="team-carousel-controls">
        <button type="button" aria-label="Previous service" disabled={active === 0} onClick={() => moveTo(active - 1)}><ArrowLeft size={18} /></button>
        <p aria-live="polite" aria-atomic="true"><strong>{active + 1}</strong> / {services.length}</p>
        <button type="button" aria-label="Next service" disabled={active === services.length - 1} onClick={() => moveTo(active + 1)}><ArrowRight size={18} /></button>
      </div>
      <p className="team-carousel-hint">Swipe or use the arrows to explore our services</p>
    </div>}
  </div>
}

ServiceCarousel.propTypes = {
  services: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string.isRequired })).isRequired,
  onLearnMore: PropTypes.func.isRequired,
  placeholderImage: PropTypes.string.isRequired,
  className: PropTypes.string,
}
