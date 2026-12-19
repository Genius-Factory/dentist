/* eslint-disable react/prop-types */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth, useUser } from '@clerk/clerk-react'
import { Navigate } from 'react-router-dom'
import { Archive, ArchiveRestore, Bell, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, FileText, Filter, Inbox, Mail, MailOpen, MoreVertical, Phone, Plus, Reply, Search, Star, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { createEnquiry, getEnquiries, updateEnquiry } from '../lib/recordsApi'
import { useLocale } from '../contexts/LocaleContext'
import './ContactInboxPage.css'

const tabs = [['all', 'All Inquiries', Inbox], ['unread', 'Unread', Bell], ['read', 'Read', Check], ['archived', 'Archived', Archive]]
const initialData = { items: [], stats: {}, counts: {}, sources: [], pagination: {} }
const subjectOf = item => item.subject || (item.service ? `${item.service} – Inquiry` : 'General Inquiry')
const replyDetails = item => ({ subject: `Re: ${subjectOf(item)}`, body: `Hello ${item.name},\n\n\n\n--- Original inquiry ---\nReference: ${item.id}\nFrom: ${item.name} <${item.email}>\nDate: ${new Date(item.created_at).toLocaleString()}\n${item.phone ? `Phone: ${item.phone}\n` : ''}Subject: ${subjectOf(item)}\n\n${item.message}` })
const replyUrl = item => `mailto:${encodeURIComponent(item.email)}?${new URLSearchParams(replyDetails(item)).toString().replace(/\+/g, '%20')}`

export default function ContactInboxPage() {
  const { user, isLoaded } = useUser()
  if (!isLoaded) return <p role="status" className="inquiries-state">Loading inquiries…</p>
  if (!user) return <Navigate to="/sign-in?redirect_url=/contact/inbox" replace />
  if (!['admin', 'superadmin', 'secretary'].includes(user.publicMetadata?.role)) return <Navigate to="/" replace />
  return <InquiryDashboard />
}

function InquiryDashboard() {
  const { getToken } = useAuth()
  const { t } = useLocale()
  const [data, setData] = useState(initialData)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState({ search: '', tab: 'all', sort: 'newest', page: 1, favorite: 'false', source: '' })
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [pending, setPending] = useState(new Set())
  const pendingRef = useRef(new Set())
  const generation = useRef(0)
  const reload = useCallback(() => setRefresh(value => value + 1), [])
  const filter = changes => setQuery(current => ({ ...current, ...changes, page: 1 }))

  useEffect(() => {
    const timer = setTimeout(() => setQuery(current => current.search === search.trim() ? current : { ...current, search: search.trim(), page: 1 }), 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const controller = new AbortController()
    const current = ++generation.current
    setLoading(true)
    setError('')
    getEnquiries(getToken, { ...query, limit: 20 }, controller.signal).then(result => {
      if (controller.signal.aborted || current !== generation.current) return
      if (query.page > Math.max(1, result.pagination.totalPages)) { setQuery(q => ({ ...q, page: Math.max(1, result.pagination.totalPages) })); return }
      setData(result)
    }).catch(err => { if (!controller.signal.aborted && current === generation.current) setError(err.message) })
      .finally(() => { if (!controller.signal.aborted && current === generation.current) setLoading(false) })
    return () => controller.abort()
  }, [getToken, query, refresh])

  async function change(item, changes, notice) {
    if (pendingRef.current.has(item.id)) return
    pendingRef.current.add(item.id)
    setPending(new Set(pendingRef.current))
    try {
      await updateEnquiry(getToken, item.id, changes)
      generation.current++
      toast.success(notice)
      reload()
    } catch (err) { toast.error(err.message) }
    finally { pendingRef.current.delete(item.id); setPending(new Set(pendingRef.current)) }
  }

  return <section className="inquiries-dashboard" aria-labelledby="inquiries-title">
    <header className="inquiries-header">
      <div className="inquiries-heading"><span className="inquiries-header-icon"><Mail size={32} /></span><div><h1 id="inquiries-title">Message Inquiries</h1><p>Contact inquiries from your website, including contact form submissions and direct emails.</p></div></div>
      <div className="inquiries-tools"><label className="inquiries-search"><Search size={21} /><input aria-label={t('Search inquiries')} placeholder={t('Search inquiries...')} value={search} maxLength={200} onChange={e => setSearch(e.target.value)} /></label><button className={`inquiries-icon-button ${filtersOpen || query.favorite === 'true' || query.source ? 'is-active' : ''}`} aria-label="Filter inquiries" aria-expanded={filtersOpen} aria-controls="inquiry-filters" onClick={() => setFiltersOpen(open => !open)}><Filter size={23} /></button><button className="inquiries-primary" onClick={() => setAdding(true)}><Plus size={20} /> Add Inquiry</button></div>
    </header>
    {filtersOpen && <div className="inquiries-filters" id="inquiry-filters"><label><input type="checkbox" checked={query.favorite === 'true'} onChange={e => filter({ favorite: String(e.target.checked) })} /> Favorites only</label><label>Source <select value={query.source} onChange={e => filter({ source: e.target.value })}><option value="">All sources</option>{data.sources.map(source => <option key={source}>{source}</option>)}</select></label><button onClick={() => { setSearch(''); filter({ search: '', favorite: 'false', source: '' }) }}>Clear filters</button></div>}
    <div className="inquiries-stats" aria-label="Inquiry statistics">
      {[[Mail, 'Total Inquiries', 'total'], [MailOpen, 'Read', 'read'], [Clock3, 'Unread', 'unread']].map(([Icon, label, key]) => <div className={`inquiries-stat inquiries-stat-${key}`} key={key}><span><Icon size={31} /></span><div><p>{label}</p><strong>{data.stats[key] ?? '—'}</strong></div></div>)}
    </div>
    <div className="inquiries-navigation"><div className="inquiries-tabs" aria-label="Inquiry status filters">{tabs.map(([key, label, Icon]) => <button key={key} aria-pressed={query.tab === key} className={query.tab === key ? 'is-active' : ''} onClick={() => filter({ tab: key })}><Icon size={21} /><span>{label} ({data.counts[key] ?? '—'})</span></button>)}</div><label className="inquiries-sort">Sort by: <select aria-label="Sort inquiries" value={query.sort} onChange={e => filter({ sort: e.target.value })}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="unread">Unread first</option></select></label></div>
    <div aria-busy={loading} className="inquiries-list">
      {error ? <div role="alert" className="inquiries-state inquiries-error"><p>{error}</p><button onClick={reload}>Try again</button></div>
        : loading ? <div className="inquiries-state" role="status"><span className="inquiries-spinner" />Loading inquiries…</div>
          : !data.items.length ? <div className="inquiries-state"><Inbox size={40} /><h2>No {query.tab === 'all' ? '' : `${query.tab} `}inquiries found</h2><p>{query.search || query.source || query.favorite === 'true' ? 'Try a different search or clear your filters.' : 'Inquiries will appear here when they arrive.'}</p></div>
            : data.items.map(item => <InquiryCard key={item.id} item={item} pending={pending.has(item.id)} change={change} clinicEmail={data.clinicEmail} />)}
    </div>
    {!loading && !error && data.pagination.total > 0 && <nav className="inquiries-pagination" aria-label="Inquiry pages"><p>Showing {(query.page - 1) * 20 + 1}–{Math.min(query.page * 20, data.pagination.total)} of {data.pagination.total} inquiries</p><div><button aria-label="Previous page" disabled={query.page <= 1} onClick={() => setQuery(q => ({ ...q, page: q.page - 1 }))}><ChevronLeft size={18} /></button><span>Page {query.page} of {data.pagination.totalPages}</span><button aria-label="Next page" disabled={query.page >= data.pagination.totalPages} onClick={() => setQuery(q => ({ ...q, page: q.page + 1 }))}><ChevronRight size={18} /></button></div></nav>}
    {adding && <AddInquiryDialog getToken={getToken} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload() }} />}
  </section>
}

function InquiryCard({ item, pending, change, clinicEmail }) {
  const [expanded, setExpanded] = useState(false)
  const unread = item.status === 'new'
  const initials = item.name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase()
  const gmail = new URLSearchParams({ view: 'cm', fs: '1', authuser: clinicEmail, to: item.email, su: replyDetails(item).subject, body: replyDetails(item).body })
  return <article className={`inquiry-card ${unread && !item.archived ? 'is-unread' : ''}`}>
    <span className="inquiry-avatar" aria-hidden="true">{initials}</span>
    <div className="inquiry-content"><div className="inquiry-title"><h2>{item.name}</h2><span className={`inquiry-badge ${unread ? 'is-new' : ''}`}>{item.archived ? 'Archived' : unread ? 'New' : 'Read'}</span></div>
      <div className="inquiry-meta"><span><CalendarDays size={18} /><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></span><a href={`mailto:${encodeURIComponent(item.email)}`}><Mail size={18} />{item.email}</a>{item.phone && <a href={`tel:${item.phone.replace(/[^+\d]/g, '')}`}><Phone size={18} />{item.phone}</a>}<span className="inquiry-source"><FileText size={16} />{item.source || 'Contact Form'}</span></div>
      <h3>{subjectOf(item)}</h3><p className={`inquiry-message ${expanded ? 'is-expanded' : ''}`}>{item.message}</p>
      <div className="inquiry-actions"><button disabled={pending} className={unread ? 'inquiries-primary' : ''} onClick={() => change(item, { status: unread ? 'handled' : 'new' }, `Inquiry marked as ${unread ? 'read' : 'unread'}.`)}>{unread ? <Check size={20} /> : <Mail size={20} />}Mark as {unread ? 'Read' : 'Unread'}</button><a href={replyUrl(item)} onClick={() => toast('Reply from your clinic email account in your mail app.')}><Reply size={20} /> Reply</a><button disabled={pending} onClick={() => change(item, { archived: !item.archived }, item.archived ? 'Inquiry restored to inbox.' : 'Inquiry archived. You can restore it from Archived.')}>{item.archived ? <ArchiveRestore size={20} /> : <Archive size={20} />}{item.archived ? 'Restore' : 'Archive'}</button></div>
    </div>
    <div className="inquiry-utilities"><button className={`inquiries-icon-button ${item.favorite ? 'is-favorite' : ''}`} disabled={pending} aria-label={`${item.favorite ? 'Remove' : 'Add'} favorite for ${item.name}`} aria-pressed={item.favorite} onClick={() => change(item, { favorite: !item.favorite }, item.favorite ? 'Favorite removed.' : 'Inquiry added to favorites.')}><Star size={23} fill={item.favorite ? 'currentColor' : 'none'} /></button><details className="inquiry-more"><summary aria-label={`More options for ${item.name}`}><MoreVertical size={23} /></summary><div><button onClick={e => { setExpanded(value => !value); e.currentTarget.closest('details').open = false }}>{expanded ? 'Show preview' : 'View full message'}</button><button onClick={async e => { e.currentTarget.closest('details').open = false; try { await navigator.clipboard.writeText(item.email); toast.success('Email address copied.') } catch { toast.error('Unable to copy. Select the email address to copy it.') } }}>Copy email address</button>{clinicEmail && <a href={`https://mail.google.com/mail/?${gmail}`} target="_blank" rel="noreferrer">Reply in clinic Gmail</a>}</div></details></div>
  </article>
}

function AddInquiryDialog({ getToken, onClose, onSaved }) {
  const dialog = useRef(null)
  const savingRef = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { const node = dialog.current; node.showModal(); return () => node.close() }, [])
  async function submit(event) {
    event.preventDefault()
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true); setError('')
    const body = Object.fromEntries(new FormData(event.currentTarget))
    try { await createEnquiry(getToken, body); toast.success('Inquiry added.'); onSaved() }
    catch (err) { setError(err.message) }
    finally { savingRef.current = false; setSaving(false) }
  }
  return <dialog className="inquiries-dialog inquiries-dashboard" ref={dialog} aria-labelledby="add-inquiry-title" onCancel={event => { if (savingRef.current) event.preventDefault(); else onClose() }}><form onSubmit={submit}><header><h2 id="add-inquiry-title">Add Inquiry</h2><button type="button" aria-label="Close add inquiry" disabled={saving} onClick={onClose}><X size={22} /></button></header><p>Record a message received by your clinic.</p>{error && <p role="alert" className="inquiries-error">{error}</p>}<label>Full name<input name="name" required minLength={2} maxLength={120} autoFocus /></label><label>Email address<input name="email" type="email" required maxLength={254} /></label><label>Phone number (optional)<input name="phone" type="tel" maxLength={40} /></label><label>Subject (optional)<input name="subject" maxLength={160} /></label><label>Message<textarea name="message" required minLength={10} maxLength={4000} rows={5} /></label><footer><button type="button" disabled={saving} onClick={onClose}>Cancel</button><button className="inquiries-primary" disabled={saving} type="submit">{saving ? 'Saving…' : 'Add Inquiry'}</button></footer></form></dialog>
}
