import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@clerk/clerk-react'
import { ArrowRight, CalendarDays, Check, ChevronDown, Clock3, Headphones, Heart, LockKeyhole, Mail, MapPin, Phone, Play, Plus, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import clinicImage from '../assets/clinic-visit.png'
import googleMapsDarkBadge from '../assets/googlemaps-dark.png'
import googleMapsLightBadge from '../assets/googlemaps-light.png'
import { getClinicSettings } from '../lib/recordsApi'
import { formatAppointmentTime } from '../lib/appointmentDateTime'
import './ContactPage.css'

const clinic = {
  phone: '+961 47 472 482', email: 'hello@dentistclinic.com',
}
const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const mapsUrl = 'https://maps.google.com'

const faqs = [
  { question: 'How do I book an appointment?', answer: 'Use the Book an appointment button to choose a service and request a time. Our team will confirm the details with you.' },
  { question: 'Do you accept dental insurance?', answer: 'We work with many dental insurance plans. Contact our team with your provider details and we’ll help you understand your coverage.' },
  { question: 'What should I bring to my first visit?', answer: 'Please bring a photo ID, your insurance information (if applicable), and a list of any medications you take.' },
  { question: 'How can I reschedule my appointment?', answer: 'Call us or send a message at least 24 hours before your visit, and we’ll find another time that works for you.' },
]

function ContactIcon({ children }) { return <span className="contact-icon">{children}</span> }

export default function ContactPage() {
  const { getToken } = useAuth()
  const [openFaq, setOpenFaq] = useState(null)
  const [sent, setSent] = useState(false)
  const [hours, setHours] = useState(null)

  useEffect(() => {
    let active = true
    getClinicSettings(getToken).then((settings) => { if (active) setHours(settings) }).catch(() => {})
    return () => { active = false }
  }, [getToken])

  const openingDays = hours?.workingDays?.length ? hours.workingDays : null
  const daySummary = openingDays?.length === 7 ? 'Every day' : openingDays?.length === 5 && [1, 2, 3, 4, 5].every((day) => openingDays.includes(day)) ? 'Mon – Fri' : openingDays?.map((day) => dayNames[day]).join(', ')
  const openingTime = hours?.openingTime ? formatAppointmentTime(hours.openingTime) : null
  const closingTime = hours?.closingTime ? formatAppointmentTime(hours.closingTime) : null

  function submitMessage(event) {
    event.preventDefault()
    setSent(true)
    toast.success('Thanks for reaching out. Our team will be in touch shortly.')
    event.currentTarget.reset()
  }

  return (
    <main className="contact-page">
      <section className="contact-hero">
        <div className="contact-hero-copy">
          <p className="contact-eyebrow"><ShieldCheck size={14} /> We’re here to help</p>
          <h1>Let’s talk about<br />your <span>dental care</span></h1>
          <p className="contact-lead">Whether you’re ready to book, have a question, or just want some advice — our friendly team is here to help. We’re committed to making your dental experience simple, comfortable, and stress-free.</p>
          <div className="contact-hero-actions"><Link className="contact-primary" to="/reservation">Book an appointment <ArrowRight size={17} /></Link><a className="contact-secondary" href="tel:+96147472482"><Play size={16} /> Talk to our team</a></div>
        </div>
        <div className="contact-hero-visual"><img src={clinicImage} alt="Our friendly dental team ready to help" /><div className="contact-note"><span><Heart size={19} fill="currentColor" /></span><strong>Friendly people.<br />Real support.<br />Brighter smiles.</strong><i /></div></div>
        <div className="contact-decoration contact-decoration-one" /><div className="contact-decoration contact-decoration-two" />
      </section>

      <section className="contact-info" aria-label="Contact information">
        <a className="contact-info-item" href="tel:+96147472482"><ContactIcon><Phone size={22} fill="currentColor" /></ContactIcon><span><small>Call us</small><strong>{clinic.phone}</strong><em>{daySummary && openingTime && closingTime ? `${daySummary}, ${openingTime} – ${closingTime}` : 'Clinic hours'}</em></span></a>
        <a className="contact-info-item" href="mailto:hello@dentistclinic.com"><ContactIcon><Mail size={22} fill="currentColor" /></ContactIcon><span><small>Email us</small><strong>{clinic.email}</strong><em>We reply within 24 hours</em></span></a>
        <div className="contact-info-item contact-location-item"><ContactIcon><MapPin size={22} fill="currentColor" /></ContactIcon><span className="contact-location-copy"><small>Visit our clinic</small><strong>Street, City</strong><em>Beirut, Lebanon</em></span><a className="contact-map-tile" href={mapsUrl} target="_blank" rel="noreferrer" aria-label="Open Google Maps"><img className="maps-badge-dark" src={googleMapsDarkBadge} alt="Find us on Google Maps" /><img className="maps-badge-light" src={googleMapsLightBadge} alt="" aria-hidden="true" /></a></div>
        <div className="contact-info-item"><ContactIcon><Clock3 size={22} fill="currentColor" /></ContactIcon><span><small>Working hours</small><strong>{daySummary && openingTime && closingTime ? `${daySummary}: ${openingTime} – ${closingTime}` : 'Hours not set'}</strong><em>Schedule managed by the clinic</em></span></div>
      </section>

      <section className="contact-main-grid">
        <article className="contact-card contact-form-card">
          <p className="contact-kicker">Get in touch</p><h2>Send us a message</h2><p className="contact-card-intro">Fill out the form below and our team will get back to you shortly.</p>
          {sent && <p className="contact-success" role="status"><Check size={17} /> Your message is ready. We’ll be in touch soon.</p>}
          <form className="contact-form" onSubmit={submitMessage} onChange={() => sent && setSent(false)}>
            <label>Full name <b>*</b><input name="name" autoComplete="name" placeholder="Your full name" required /></label>
            <label>Email address <b>*</b><input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
            <label>Phone number<input name="phone" type="tel" autoComplete="tel" placeholder="+1 (555) 123-4567" /></label>
            <label>Service interest<span className="select-wrap"><select name="service" defaultValue=""><option value="">Select a service</option><option>General dentistry</option><option>Cosmetic dentistry</option><option>Teeth cleaning</option><option>Emergency dental care</option><option>Other</option></select><ChevronDown size={16} /></span></label>
            <label>Preferred date<span className="date-wrap"><CalendarDays size={17} /><input name="date" type="date" aria-label="Preferred date" /></span></label>
            <label>Message<textarea name="message" rows="2" placeholder="How can we help you?" /></label>
            <div className="contact-form-footer"><button className="contact-primary" type="submit">Send message <ArrowRight size={17} /></button><span><LockKeyhole size={13} /> Your information is safe with us. We’ll never share your details.</span></div>
          </form>
        </article>

        <article className="contact-card clinic-card">
          <p className="contact-kicker">Our clinic</p><h2>Visit us at our clinic</h2><p className="contact-card-intro">We’d love to welcome you in person. Our modern clinic is easy to find and designed with your comfort in mind.</p>
          <div className="clinic-content"><div className="clinic-visuals"><img className="clinic-photo" src={clinicImage} alt="Bright exterior of the Dentist Care & Smile Clinic" /><div className="clinic-map" role="img" aria-label="Map preview showing the clinic location"><div className="map-road map-road-a" /><div className="map-road map-road-b" /><div className="map-road map-road-c" /><span className="map-label"><MapPin size={23} fill="currentColor" /><strong>Dentist</strong><small>Care & Smile Clinic</small></span><a href="https://maps.google.com/?q=123+Smile+Street+Healthville+CA+90210" target="_blank" rel="noreferrer" className="map-button">↗ View larger map <ArrowRight size={14} /></a></div></div>
            <div className="clinic-details"><div className="clinic-detail"><ContactIcon><MapPin size={19} fill="currentColor" /></ContactIcon><p className="clinic-address"><span><strong>Street, City</strong><br />Beirut, Lebanon</span><a href={mapsUrl} target="_blank" rel="noreferrer" className="google-maps-link"><MapPin size={13} fill="currentColor" />Google maps</a></p></div><div className="clinic-detail"><ContactIcon><Clock3 size={19} fill="currentColor" /></ContactIcon><p><strong>Opening hours</strong>{openingDays && openingTime && closingTime ? <><br />{openingDays.map((day) => <span className="hours-row" key={day}>{dayNames[day]} <i>{openingTime} – {closingTime}</i></span>)}{[0, 1, 2, 3, 4, 5, 6].filter((day) => !openingDays.includes(day)).map((day) => <span className="hours-row" key={day}>{dayNames[day]} <i>Closed</i></span>)}</> : <><br /><small>Clinic schedule unavailable</small></>}</p></div><div className="clinic-detail"><ContactIcon><Phone size={19} fill="currentColor" /></ContactIcon><p><strong>Need urgent help?</strong><a className="urgent-number" href="tel:+96147472482">{clinic.phone}</a><small>For dental emergencies, call us directly.</small></p></div></div>
          </div>
        </article>
      </section>

      <section className="contact-bottom-grid">
        <article className="contact-card faq-card"><div className="faq-heading"><div><p className="contact-kicker">Quick answers</p><h2>Frequently asked questions</h2><p className="contact-card-intro">Find answers to common questions, or get in touch with our team for more help.</p></div><div className="faq-list">{faqs.map((faq, index) => <div className={`faq-item ${openFaq === index ? 'is-open' : ''}`} key={faq.question}><button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)}><span className="faq-plus"><Plus size={15} /></span>{faq.question}<ChevronDown size={15} className="faq-chevron" /></button>{openFaq === index && <p>{faq.answer}</p>}</div>)}<Link className="faq-all" to="/services">View all FAQs <ArrowRight size={14} /></Link></div></div></article>
        <article className="contact-card help-card"><ContactIcon><Headphones size={22} /></ContactIcon><div><h3>Still have questions?</h3><p>Our friendly team is here to help you with anything you need.</p><a href="mailto:hello@dentistclinic.com">Contact our team <ArrowRight size={15} /></a></div></article>
      </section>
    </main>
  )
}
