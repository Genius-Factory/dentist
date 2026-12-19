import { useEffect, useState } from 'react'

import { useUser } from '@clerk/clerk-react'

import PropTypes from 'prop-types'

import { Link } from 'react-router-dom'

import { ArrowRight, Check, ChevronDown, Clock3, Headphones, Heart, LockKeyhole, Mail, MapPin, Phone, Plus, ShieldCheck } from 'lucide-react'

import clinicImage from '../assets/contact-care.webp'

import googleMapsDarkBadge from '../assets/googlemaps-dark.png'

import googleMapsLightBadge from '../assets/googlemaps-light.png'

import { getPublicClinic, getPublicServices, sendContactMessage } from '../lib/recordsApi'

import { formatAppointmentTime } from '../lib/appointmentDateTime'

import { useLocale } from '../contexts/LocaleContext'

import './ContactPage.css'



const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']





const faqs = [

  { question: 'How do I book an appointment?', answer: 'Use the Book an appointment button to choose a service and request a time. Our team will confirm the details with you.' },

  { question: 'Do you accept dental insurance?', answer: 'We work with many dental insurance plans. Contact our team with your provider details and we’ll help you understand your coverage.' },

  { question: 'What should I bring to my first visit?', answer: 'Please bring a photo ID, your insurance information (if applicable), and a list of any medications you take.' },

  { question: 'How can I reschedule my appointment?', answer: 'Call us or send a message at least 24 hours before your visit, and we’ll find another time that works for you.' },

]



function ContactIcon({ children }) { return <span className="contact-icon">{children}</span> }



ContactIcon.propTypes = { children: PropTypes.node.isRequired }



export default function ContactPage() {

  const { language, t } = useLocale()

  const { user } = useUser()

  const canReadEnquiries = ['admin', 'superadmin', 'secretary'].includes(user?.publicMetadata?.role)

  const [clinic, setClinic] = useState({ address: 'Family Clinic, Saida', mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Family+Clinic+Saida+Lebanon' })

  const [services, setServices] = useState([])

  const [pending, setPending] = useState(false)

  const [error, setError] = useState('')

  const [hoursError, setHoursError] = useState(false)

  const mapsUrl = clinic.mapsUrl?.startsWith('https://') ? clinic.mapsUrl : undefined

  const [openFaq, setOpenFaq] = useState(null)

  const [sent, setSent] = useState(false)

  const [hours, setHours] = useState(null)



  useEffect(() => {

    let active = true

    getPublicClinic().then((settings) => { if (active) { setHours(settings); setClinic(current => ({ ...current, ...settings, address: settings.address || current.address, mapsUrl: settings.mapsUrl || current.mapsUrl })) } }).catch(() => { if (active) setHoursError(true) })

    getPublicServices().then(data => { if (active) setServices(data) }).catch(() => {})

    return () => { active = false }

  }, [])



  const openingDays = hours?.workingDays?.length ? hours.workingDays : null

  const daySummary = openingDays?.length === 7 ? t('Every day') : openingDays?.length === 5 && [1, 2, 3, 4, 5].every((day) => openingDays.includes(day)) ? t('Mon – Fri') : openingDays?.map((day) => t(dayNames[day])).join(language === 'ar' ? '، ' : ', ')

  const openingTime = hours?.openingTime ? formatAppointmentTime(hours.openingTime, language) : null

  const closingTime = hours?.closingTime ? formatAppointmentTime(hours.closingTime, language) : null



  async function submitMessage(event) {

    event.preventDefault()

    if (pending) return

    const form = event.currentTarget

    setPending(true); setError(''); setSent(false)

    try {

      await sendContactMessage(Object.fromEntries(new FormData(form)))

      setSent(true); form.reset()

    } catch (err) { setError(err.message) }

    finally { setPending(false) }

  }



  useEffect(() => {

    const previous = document.title

    document.title = t('Contact the clinic | Dentist')

    return () => { document.title = previous }

  }, [t])



  return (

    <div className="contact-page">

      {canReadEnquiries && <p className="staff-inbox-link"><Link to="/contact/inbox">View contact enquiries <ArrowRight size={16} /></Link></p>}

      <section className="contact-hero">

        <div className="contact-hero-copy">

          <p className="contact-eyebrow"><ShieldCheck size={14} /> We’re here to help</p>

          <h1>Let’s talk about<br /><span>your dental care</span></h1>

          <p className="contact-lead">Whether you’re ready to book, have a question, or just want some advice — our friendly team is here to help. We’re committed to making your dental experience simple, comfortable, and stress-free.</p>

          <div className="contact-hero-actions"><Link className="contact-primary" to="/reservation">Book an appointment <ArrowRight size={17} /></Link><a className="contact-secondary" href={clinic.phone ? `tel:${clinic.phone.replace(/[^+0-9]/g, '')}` : "#contact-form"}><Phone size={16} /> {clinic.phone ? 'Call the clinic' : 'Contact our team'}</a></div>

        </div>

        <div className="contact-hero-visual"><img src={clinicImage} alt="Dental professional caring for a patient" width="1000" height="667" /><div className="contact-note"><span><Heart size={19} fill="currentColor" /></span><strong>Friendly people.<br />Real support.<br />Brighter smiles.</strong><i /></div></div>

        <div className="contact-decoration contact-decoration-one" /><div className="contact-decoration contact-decoration-two" />

      </section>



      <section className="contact-info" aria-label="Contact information">

        <a className="contact-info-item" href={clinic.phone ? `tel:${clinic.phone.replace(/[^+0-9]/g, '')}` : "#contact-form"}><ContactIcon><Phone size={22} fill="currentColor" /></ContactIcon><span><small>Call us</small><strong>{clinic.phone || 'Send an enquiry'}</strong><em>{daySummary && openingTime && closingTime ? `${daySummary}${language === 'ar' ? '،' : ','} ${openingTime} – ${closingTime}` : 'Clinic hours'}</em></span></a>

        <a className="contact-info-item" href={clinic.email ? `mailto:${clinic.email || 'Use our contact form'}` : "#contact-form"}><ContactIcon><Mail size={22} fill="currentColor" /></ContactIcon><span><small>Email us</small><strong>{clinic.email || 'Use our contact form'}</strong><em>Replies during clinic hours</em></span></a>

        <div className="contact-info-item contact-location-item"><ContactIcon><MapPin size={22} fill="currentColor" /></ContactIcon><span className="contact-location-copy"><small>Visit our clinic</small><strong>{clinic.address || 'Contact us for directions'}</strong><em>Confirm your visit before travelling</em></span><a className="contact-map-tile" href={mapsUrl} target="_blank" rel="noreferrer" aria-label="Open Google Maps"><img className="maps-badge-dark" src={googleMapsDarkBadge} alt="Find us on Google Maps" /><img className="maps-badge-light" src={googleMapsLightBadge} alt="" aria-hidden="true" /></a></div>

        <div className="contact-info-item"><ContactIcon><Clock3 size={22} fill="currentColor" /></ContactIcon><span><small>Working hours</small><strong>{daySummary && openingTime && closingTime ? `${daySummary}: ${openingTime} – ${closingTime}` : hoursError ? 'Call to confirm hours' : hours === null ? 'Loading hours...' : 'Contact us for hours'}</strong><em>Local clinic time</em></span></div>

      </section>



      <section className="contact-main-grid">

        <article className="contact-card contact-form-card">

          <p className="contact-kicker">Get in touch</p><h2>Send us a message</h2><p className="contact-card-intro">Send a general enquiry. To request an appointment, use Book an appointment. For urgent concerns, call the clinic.</p>

          {sent && <p className="contact-success" role="status"><Check size={17} /> Your message is ready. We’ll be in touch soon.</p>}

          {error && <p className="contact-error" role="alert">{error}</p>}

          <form id="contact-form" className="contact-form" onSubmit={submitMessage} onChange={() => sent && setSent(false)}>

            <label><span>Full name <b>*</b></span><input name="name" autoComplete="name" placeholder="Your full name" minLength={2} maxLength={120} required /></label>

            <label><span>Email address <b>*</b></span><input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required /></label>

            <label>Phone number<input name="phone" type="tel" autoComplete="tel" placeholder="+961 phone number" maxLength={40} /></label>

            <label>Service interest<span className="select-wrap"><select name="service" defaultValue=""><option value="">Select a service</option>{services.map(service => <option key={service.id} value={service.name}>{service.name}</option>)}<option value="Other">Other</option></select><ChevronDown size={16} /></span></label>



            <label><span>Message <b>*</b></span><textarea required minLength={10} maxLength={4000} name="message" rows="2" placeholder="How can we help? Please avoid sensitive medical details." /></label>

            <label className="contact-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label><div className="contact-form-footer"><button disabled={pending} className="contact-primary" type="submit">{pending ? 'Sending...' : 'Send message'} <ArrowRight size={17} /></button><span><LockKeyhole size={13} /> We store your enquiry so clinic staff can respond. Please avoid sending medical records.</span></div>

          </form>

        </article>



        <article className="contact-card clinic-card">

          <p className="contact-kicker">Our clinic</p><h2>Visit us at our clinic</h2><p className="contact-card-intro">We’d love to welcome you in person. Contact us for directions and any access requirements before your visit.</p>

          <div className="clinic-content"><div className="clinic-visuals"><div className="clinic-directions"><MapPin size={30} /><strong>Family Clinic, Saida</strong><p>Saida, Lebanon. Contact our team to confirm the entrance, parking, and accessibility arrangements.</p>{mapsUrl && <a href={mapsUrl} target="_blank" rel="noreferrer" className="contact-secondary">Find on Google Maps <ArrowRight size={16} /></a>}</div></div>

            <div className="clinic-details"><div className="clinic-detail"><ContactIcon><MapPin size={19} fill="currentColor" /></ContactIcon><p className="clinic-address"><span><strong>{clinic.address || 'Contact us for directions'}</strong><br />Confirm your visit before travelling</span>{mapsUrl && <a href={mapsUrl} target="_blank" rel="noreferrer" className="google-maps-link"><MapPin size={13} fill="currentColor" />Google Maps</a>}</p></div><div className="clinic-detail"><ContactIcon><Clock3 size={19} fill="currentColor" /></ContactIcon><p><strong>Opening hours</strong>{openingDays && openingTime && closingTime ? <><br />{openingDays.map((day) => <span className="hours-row" key={day}>{dayNames[day]} <i>{openingTime} – {closingTime}</i></span>)}{[0, 1, 2, 3, 4, 5, 6].filter((day) => !openingDays.includes(day)).map((day) => <span className="hours-row" key={day}>{dayNames[day]} <i>Closed</i></span>)}</> : <><br /><small>Clinic schedule unavailable</small></>}</p></div><div className="clinic-detail"><ContactIcon><Phone size={19} fill="currentColor" /></ContactIcon><p><strong>{clinic.phone ? 'Need urgent help?' : 'Before your visit'}</strong><a className="urgent-number" href={clinic.phone ? `tel:${clinic.phone.replace(/[^+0-9]/g, '')}` : "#contact-form"}>{clinic.phone || 'Send an enquiry'}</a><small>{clinic.phone ? 'For urgent dental enquiries, call during opening hours.' : 'Send a general enquiry to confirm visit details.'}</small></p></div></div>

          </div>

        </article>

      </section>



      <section className="contact-bottom-grid">

        <article className="contact-card faq-card"><div className="faq-heading"><div><p className="contact-kicker">Quick answers</p><h2>Frequently asked questions</h2><p className="contact-card-intro">Find answers to common questions, or get in touch with our team for more help.</p></div><div className="faq-list">{faqs.map((faq, index) => <div className={`faq-item ${openFaq === index ? 'is-open' : ''}`} key={faq.question}><button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)}><span className="faq-plus"><Plus size={15} /></span>{faq.question}<ChevronDown size={15} className="faq-chevron" /></button>{openFaq === index && <p>{faq.answer}</p>}</div>)}<Link className="faq-all" to="/services">Explore our services <ArrowRight size={14} /></Link></div></div></article>

        <article className="contact-card help-card"><ContactIcon><Headphones size={22} /></ContactIcon><div><h3>Still have questions?</h3><p>Our friendly team is here to help you with anything you need.</p><a href={clinic.email ? `mailto:${clinic.email || 'Use our contact form'}` : "#contact-form"}>Contact our team <ArrowRight size={15} /></a></div></article>

      </section>

    </div>

  )

}

