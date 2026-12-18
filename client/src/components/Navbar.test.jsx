// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Navbar from './Navbar'
import { getUnreadEnquiryCount, INQUIRIES_CHANGED_EVENT } from '../lib/recordsApi'

const auth = vi.hoisted(() => ({ user: { id: 'staff', publicMetadata: { role: 'admin' } }, getToken: vi.fn() }))
vi.mock('@clerk/clerk-react', () => ({
  useUser: () => ({ user: auth.user }), useAuth: () => ({ getToken: auth.getToken }),
  SignedIn: ({ children }) => children, SignedOut: () => null, UserButton: () => null,
}))
vi.mock('../lib/recordsApi', () => ({ getUnreadEnquiryCount: vi.fn(), INQUIRIES_CHANGED_EVENT: 'clinic:inquiries-changed' }))
const renderNav = () => render(<MemoryRouter><Navbar /></MemoryRouter>)
beforeEach(() => {
  auth.user = { id: 'staff', publicMetadata: { role: 'admin' } }
  getUnreadEnquiryCount.mockResolvedValue({ unread: 2 })
})
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.useRealTimers() })

test.each(['admin', 'superadmin', 'secretary'])('%s sees the unread indicator on the Inquiries link', async role => {
  auth.user.publicMetadata.role = role
  renderNav()
  const link = await screen.findByRole('link', { name: 'Inquiries, 2 unread messages' })
  expect(link.querySelector('span[aria-hidden="true"]')).not.toBeNull()
})

test('badge disappears immediately after the last inquiry is handled', async () => {
  renderNav(); await screen.findByRole('link', { name: 'Inquiries, 2 unread messages' })
  getUnreadEnquiryCount.mockResolvedValueOnce({ unread: 0 })
  act(() => { window.dispatchEvent(new Event(INQUIRIES_CHANGED_EVENT)) })
  const link = await screen.findByRole('link', { name: 'Inquiries', exact: true })
  expect(link.querySelector('span[aria-hidden="true"]')).toBeNull()
})

test('background refresh picks up incoming messages and stops on unmount', async () => {
  const view = renderNav(); await screen.findByRole('link', { name: 'Inquiries, 2 unread messages' })
  vi.useFakeTimers()
  // Re-mount so the polling interval is controlled by the fake clock.
  view.unmount()
  const next = renderNav()
  await act(async () => {})
  getUnreadEnquiryCount.mockResolvedValue({ unread: 3 })
  await act(async () => { vi.advanceTimersByTime(60000) })
  expect(screen.getByRole('link', { name: 'Inquiries, 3 unread messages' })).toBeTruthy()
  next.unmount()
  const count = getUnreadEnquiryCount.mock.calls.length
  await act(async () => { vi.advanceTimersByTime(60000) })
  expect(getUnreadEnquiryCount).toHaveBeenCalledTimes(count)
})

test('patients never request staff inquiry counts', () => {
  auth.user.publicMetadata.role = 'client'
  renderNav()
  expect(getUnreadEnquiryCount).not.toHaveBeenCalled()
  expect(screen.queryByRole('link', { name: /Inquiries/ })).toBeNull()
})

test('unread indicator retains the exact count in its accessible label and tooltip', async () => {
  getUnreadEnquiryCount.mockResolvedValueOnce({ unread: 150 })
  renderNav()
  await waitFor(() => expect(screen.getByRole('link', { name: 'Inquiries, 150 unread messages' }).title).toBe('Inquiries (150 unread)'))
})
