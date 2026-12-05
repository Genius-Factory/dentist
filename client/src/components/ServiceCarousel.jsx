import { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import ServiceCard from './ServiceCard'

export default function ServiceCarousel({ services, onLearnMore, placeholderImage, className = '' }) {
  const track = useRef(null)
  const [active, setActive] = useState(0)
  const activeRef = useRef(0)
  activeRef.current = active
  const [itemsPerView, setItemsPerView] = useState(() => window.innerWidth <= 700 ? 1 : window.innerWidth <= 1000 ? 2 : 4)

  useEffect(() => {
    const updateItemsPerView = () => setItemsPerView(window.innerWidth <= 700 ? 1 : window.innerWidth <= 1000 ? 2 : 4)
    window.addEventListener('resize', updateItemsPerView)
    return () => window.removeEventListener('resize', updateItemsPerView)
  }, [])

  const moveTo = (index) => {
    const element = track.current
    const normalized = ((index % services.length) + services.length) % services.length
    const slide = element.children[normalized]
    if (!slide) return
    setActive(normalized)
    element.scrollTo({ left: slide.offsetLeft, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  const syncActive = () => {
    const element = track.current
    const slides = Array.from(element.children)
    const closest = slides.reduce((best, slide, index) => (
      Math.abs(slide.offsetLeft - element.scrollLeft) < Math.abs(slides[best].offsetLeft - element.scrollLeft) ? index : best
    ), 0)
    setActive(closest)
  }

  useEffect(() => {
    if (services.length < 2) return undefined
    const timer = window.setInterval(() => {
      const next = activeRef.current + itemsPerView >= services.length ? 0 : activeRef.current + itemsPerView
      moveTo(next)
    }, 2000)
    return () => window.clearInterval(timer)
  }, [services.length, itemsPerView])

  return <div className={`services-carousel ${className}`}>
    <div className="service-card-grid" ref={track} onScroll={syncActive}>
      {services.map((service) => <div className="service-slide" key={service.id}>
        <ServiceCard service={service} onLearnMore={onLearnMore} placeholderImage={placeholderImage} />
      </div>)}
    </div>
    {services.length > 1 && <div className="services-carousel-navigation">
      <div className="team-carousel-controls">
        <button type="button" aria-label="Previous services" onClick={() => moveTo(active - itemsPerView < 0 ? Math.floor((services.length - 1) / itemsPerView) * itemsPerView : active - itemsPerView)}><ArrowLeft size={18} /></button>
        <p aria-live="polite" aria-atomic="true"><strong>{Math.floor(active / itemsPerView) + 1}</strong> / {Math.ceil(services.length / itemsPerView)}</p>
        <button type="button" aria-label="Next services" onClick={() => moveTo(active + itemsPerView >= services.length ? 0 : active + itemsPerView)}><ArrowRight size={18} /></button>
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
