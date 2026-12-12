import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/clerk-react'
import { getEnquiries, updateEnquiry } from '../lib/recordsApi'
import './ContactPage.css'
export default function ContactInboxPage() {
  const { getToken } = useAuth()
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    getEnquiries(getToken).then(data => { if (active) setItems(data) }).catch(err => { if (active) setError(err.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [getToken])
  async function changeStatus(item) {
    setError('')
    const status = item.status === 'new' ? 'handled' : 'new'
    try {
      await updateEnquiry(getToken, item.id, status)
      setItems(current => current.map(row => row.id === item.id ? { ...row, status } : row))
    } catch (err) { setError(err.message) }
  }
  return <section className="contact-page"><h1>Contact enquiries</h1><p>Latest 100 enquiries. Reply using your clinic email account.</p>{error && <p role="alert">{error}</p>}{loading && <p role="status">Loading enquiries…</p>}{!loading && !error && !items.length && <p>No enquiries yet.</p>}{items.map(item => <article className="contact-card inbox-item" key={item.id}><h2>{item.name}</h2><p>{new Date(item.created_at).toLocaleString()} · {item.status}</p><p><a href={`mailto:${item.email}`}>{item.email}</a> {item.phone && <> · {item.phone}</>}</p>{item.service && <p>Interest: {item.service}</p>}<p className="enquiry-message">{item.message}</p><button className="contact-primary" onClick={() => changeStatus(item)}>Mark {item.status === 'new' ? 'handled' : 'new'}</button></article>)}</section>
}
