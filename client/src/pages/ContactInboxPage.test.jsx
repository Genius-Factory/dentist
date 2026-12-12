// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ContactInboxPage from './ContactInboxPage'
import { createEnquiry, getEnquiries, updateEnquiry } from '../lib/recordsApi'
const auth = vi.hoisted(() => ({ user: { publicMetadata: { role: 'admin' } }, getToken: vi.fn() }))
vi.mock('@clerk/clerk-react', () => ({ useUser: () => ({ user: auth.user, isLoaded: true }), useAuth: () => ({ getToken: auth.getToken }) }))
vi.mock('../lib/recordsApi', () => ({ getEnquiries: vi.fn(), updateEnquiry: vi.fn(), createEnquiry: vi.fn() }))
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }))
const inquiry = { id: 'one', name: 'Jad Makke', email: 'jad@example.com', phone: '+71 550 207', message: 'I have a question about cleaning.', service: 'Cleaning', status: 'new', archived: false, favorite: false, created_at: '2026-12-12T13:51:00Z', source: 'Contact Form' }
const response = (items = [inquiry]) => ({ items, stats: { total: 120, read: 98, unread: 22 }, counts: { all: 120, read: 98, unread: 22, archived: 0 }, sources: ['Contact Form'], pagination: { total: 120, totalPages: 6 }, clinicEmail: 'clinic@example.com' })
const renderInbox = () => render(<MemoryRouter><ContactInboxPage /></MemoryRouter>)
beforeEach(() => {
  auth.user = { publicMetadata: { role: 'admin' } }
  getEnquiries.mockResolvedValue(response()); updateEnquiry.mockResolvedValue({ updated: true }); createEnquiry.mockResolvedValue({})
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(() => { cleanup(); vi.clearAllMocks() })

test('renders database statistics, card information and prepared email reply', async () => {
  renderInbox()
  await screen.findByRole('heading', { name: 'Jad Makke' })
  expect(screen.getByText('120', { selector: 'strong' })).toBeTruthy()
  expect(screen.getByText('JM')).toBeTruthy()
  expect(screen.getByText('+71 550 207')).toBeTruthy()
  const link = screen.getByRole('link', { name: 'Reply' }).getAttribute('href')
  expect(link).toContain('mailto:jad%40example.com')
  expect(decodeURIComponent(link)).toContain('I have a question about cleaning.')
  fireEvent.click(screen.getByLabelText('More options for Jad Makke'))
})

test('search, tabs, sort, additional filters and pagination request server results', async () => {
  renderInbox(); await screen.findByText('JM')
  fireEvent.change(screen.getByRole('textbox', { name: 'Search inquiries' }), { target: { value: 'jad' } })
  await waitFor(() => expect(getEnquiries.mock.lastCall[1].search).toBe('jad'))
  fireEvent.click(screen.getByRole('button', { name: 'Unread (22)' }))
  await waitFor(() => expect(getEnquiries.mock.lastCall[1].tab).toBe('unread'))
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort inquiries' }), { target: { value: 'oldest' } })
  await waitFor(() => expect(getEnquiries.mock.lastCall[1].sort).toBe('oldest'))
  fireEvent.click(screen.getByRole('button', { name: 'Filter inquiries' }))
  fireEvent.click(screen.getByLabelText('Favorites only'))
  await waitFor(() => expect(getEnquiries.mock.lastCall[1].favorite).toBe('true'))
  await screen.findByText('JM')
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  await waitFor(() => expect(getEnquiries.mock.lastCall[1].page).toBe(2))
})

test.each([['Mark as Read', { status: 'handled' }], ['Archive', { archived: true }], ['Add favorite for Jad Makke', { favorite: true }]])('%s updates the correct record and reloads statistics', async (name, changes) => {
  renderInbox(); await screen.findByText('JM')
  fireEvent.click(screen.getByRole('button', { name, exact: true }))
  await waitFor(() => expect(updateEnquiry).toHaveBeenCalledWith(auth.getToken, 'one', changes))
  await waitFor(() => expect(getEnquiries).toHaveBeenCalledTimes(2))
})

test('archived read inquiries offer restore and mark unread', async () => {
  getEnquiries.mockResolvedValue(response([{ ...inquiry, archived: true, status: 'handled' }]))
  renderInbox(); await screen.findByText('JM')
  fireEvent.click(screen.getByRole('button', { name: 'Restore' }))
  await waitFor(() => expect(updateEnquiry).toHaveBeenCalledWith(auth.getToken, 'one', { archived: false }))
  await screen.findByRole('button', { name: 'Mark as Unread' })
})

test('loading, error retry and empty states are visible', async () => {
  getEnquiries.mockRejectedValueOnce(new Error('Connection lost')).mockResolvedValueOnce(response([]))
  renderInbox(); expect(screen.getByRole('status').textContent).toContain('Loading inquiries')
  await screen.findByRole('alert')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByRole('heading', { name: 'No inquiries found' })
})

test('patients cannot request inbox data', () => {
  auth.user = { publicMetadata: { role: 'client' } }
  renderInbox(); expect(getEnquiries).not.toHaveBeenCalled()
})

test('manual inquiry dialog saves to the existing contact API', async () => {
  renderInbox(); await screen.findByText('JM')
  fireEvent.click(screen.getByRole('button', { name: 'Add Inquiry' }))
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Jane Doe' } })
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'jane@example.com' } })
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Please call about a booking.' } })
  fireEvent.submit(screen.getByRole('dialog').querySelector('form'))
  await waitFor(() => expect(createEnquiry).toHaveBeenCalledWith(auth.getToken, expect.objectContaining({ name: 'Jane Doe', email: 'jane@example.com' })))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})


test('a stale search response cannot replace newer results', async () => {
  let resolveOld
  getEnquiries.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve })).mockResolvedValue(response([{ ...inquiry, id: 'two', name: 'New Sender' }]))
  renderInbox()
  fireEvent.change(screen.getByRole('textbox', { name: 'Search inquiries' }), { target: { value: 'New Sender' } })
  await screen.findByRole('heading', { name: 'New Sender' })
  resolveOld(response())
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Jad Makke' })).toBeNull())
})

test('repeated action clicks wait for the first write to finish', async () => {
  let resolveUpdate
  updateEnquiry.mockImplementationOnce(() => new Promise(resolve => { resolveUpdate = resolve }))
  renderInbox(); await screen.findByText('JM')
  const button = screen.getByRole('button', { name: 'Archive', exact: true })
  fireEvent.click(button); fireEvent.click(button)
  expect(updateEnquiry).toHaveBeenCalledTimes(1)
  expect(button.disabled).toBe(true)
  resolveUpdate({ updated: true })
  await waitFor(() => expect(getEnquiries).toHaveBeenCalledTimes(2))
})
