// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import SecretaryAppointmentsPage from './SecretaryAppointmentsPage'
import { getAppointments, getProfiles, getServices } from '../lib/recordsApi'
import { localDate } from '../lib/finance'

const auth = vi.hoisted(() => ({ user: { id: 'staff', publicMetadata: { role: 'admin' } }, getToken: vi.fn() }))
vi.mock('@clerk/clerk-react', () => ({ useAuth: () => ({ getToken: auth.getToken, sessionId: 'session' }), useUser: () => ({ user: auth.user, isLoaded: true }) }))
vi.mock('../lib/recordsApi', () => ({ getAppointments: vi.fn(), getProfiles: vi.fn(), getServices: vi.fn(), updateAppointment: vi.fn() }))
vi.mock('../components/PaymentManager', () => ({ default: ({ appointment, onBillingChange }) => <button onClick={() => onBillingChange(appointment.id, { status: 'paid', chargedCents: 1000, remainingCents: 0 })}>Pay {appointment.name}</button> }))

const appointment = (name, date, status, payment) => ({
  id: name, name, date, time: '10:30', status, duration: 30,
  billing: payment ? { status: payment, chargedCents: 1000, remainingCents: payment === 'paid' ? 0 : 1000 } : undefined,
})
beforeEach(() => {
  vi.clearAllMocks()
  auth.user = { id: 'staff', publicMetadata: { role: 'admin' } }
  getProfiles.mockResolvedValue([])
  getServices.mockResolvedValue([])
  getAppointments.mockResolvedValue([
    appointment('Upcoming paid', '2099-08-04', 'approved', 'paid'),
    appointment('Upcoming partial', '2099-08-05', 'approved', 'partial'),
    appointment('Pending unbilled', '2099-08-06', 'pending'),
    appointment('Past paid', '2000-08-04', 'approved', 'paid'),
    appointment('Past unpaid', '2000-08-05', 'approved', 'unpaid'),
    appointment('Declined unbilled', '2000-08-06', 'declined', 'not_billed'),
  ])
})
afterEach(cleanup)
const open = async (endDate = '2099-12-31') => {
  render(<MemoryRouter><SecretaryAppointmentsPage /></MemoryRouter>)
  await screen.findByRole('region', { name: 'Appointment filters' })
  // Existing filter scenarios use a range that includes the future fixtures.
  if (endDate) select('To date', endDate)
}
const names = () => screen.queryAllByRole('article').map((card) => within(card).getByRole('heading', { level: 2 }).textContent)
const select = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

test.each(['admin', 'secretary', 'superadmin'])('%s can combine payment and approval filters on appointments', async (role) => {
  auth.user.publicMetadata.role = role
  await open()
  select('Payment status', 'partial')
  expect(names()).toEqual(['Upcoming partial'])
  select('Approval status', 'approved')
  expect(names()).toEqual(['Upcoming partial'])
  select('Payment status', 'paid')
  expect(names()).toEqual(['Upcoming paid'])
})

test('archives support combined filters, inclusive date ranges and sorting', async () => {
  await open()
  fireEvent.click(screen.getByRole('tab', { name: 'Archives' }))
  expect(names()).toEqual(['Declined unbilled', 'Past unpaid', 'Past paid'])
  select('Sort by date', 'oldest')
  expect(names()).toEqual(['Past paid', 'Past unpaid', 'Declined unbilled'])
  select('From date', '2000-08-05')
  select('To date', '2000-08-05')
  expect(names()).toEqual(['Past unpaid'])
  select('Payment status', 'unpaid')
  select('Approval status', 'approved')
  expect(names()).toEqual(['Past unpaid'])
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
  select('Approval status', 'declined')
  select('Payment status', 'unpaid')
  expect(names()).toEqual(['Declined unbilled'])
})

test('filters persist between tabs and reset restores the current tab', async () => {
  await open()
  select('Payment status', 'paid')
  expect(names()).toEqual(['Upcoming paid'])
  fireEvent.click(screen.getByRole('tab', { name: 'Archives' }))
  expect(names()).toEqual(['Past paid'])
  select('Approval status', 'pending')
  expect(screen.getByText('No appointments match your filters')).toBeTruthy()
  fireEvent.click(screen.getByRole('tab', { name: 'Appointments' }))
  select('Payment status', 'unpaid')
  expect(names()).toEqual(['Pending unbilled'])
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
  expect(screen.getByLabelText('To date').value).toBe(localDate())
  select('To date', '2099-12-31')
  expect(names()).toHaveLength(3)
})

test('date sort uses appointment time to order appointments on the same day', async () => {
  getAppointments.mockResolvedValue([
    { ...appointment('Morning', '2099-08-04', 'approved', 'paid'), time: '09:00' },
    { ...appointment('Afternoon', '2099-08-04', 'approved', 'paid'), time: '15:00' },
  ])
  await open()
  expect(names()).toEqual(['Afternoon', 'Morning'])
  select('Sort by date', 'oldest')
  expect(names()).toEqual(['Morning', 'Afternoon'])
})

test('filtering from a later page resets pagination before showing matching appointments', async () => {
  getAppointments.mockResolvedValue(Array.from({ length: 8 }, (_, index) => appointment(`Patient ${index}`, `2099-08-${String(index + 1).padStart(2, '0')}`, 'approved', index === 0 ? 'paid' : 'unpaid')))
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(names()).toHaveLength(2)
  select('Payment status', 'paid')
  expect(names()).toEqual(['Patient 0'])
  expect(screen.queryByRole('navigation', { name: 'Appointment pages' })).toBeNull()
})

test('payment changes immediately update the filtered list', async () => {
  await open()
  select('Payment status', 'partial')
  expect(names()).toEqual(['Upcoming partial'])
  fireEvent.click(screen.getByRole('button', { name: 'Pay Upcoming partial' }))
  expect(names()).toEqual([])
  select('Payment status', 'paid')
  expect(names()).toEqual(['Upcoming partial', 'Upcoming paid'])
})

test('invalid date ranges show a clear validation message', async () => {
  await open()
  select('From date', '2099-08-06')
  select('To date', '2099-08-04')
  expect(screen.getByRole('alert').textContent).toBe('From date must be on or before To date.')
  expect(names()).toEqual([])
})

test('payment options are limited to the requested four and Unpaid includes unbilled appointments', async () => {
  await open()
  const options = within(screen.getByLabelText('Payment status')).getAllByRole('option')
  expect(options.map((option) => option.textContent)).toEqual(['All', 'Paid', 'Unpaid', 'Partially paid'])
  select('Payment status', 'unpaid')
  expect(names()).toEqual(['Pending unbilled'])
  fireEvent.click(screen.getByRole('tab', { name: 'Archives' }))
  expect(names()).toEqual(['Declined unbilled', 'Past unpaid'])
})

test('overview shows totals for the selected tab, including Archives', async () => {
  await open()
  const overview = () => screen.getByRole('complementary', { name: 'Appointment status totals' })
  const count = (label) => within(overview()).getByText(label).parentElement.querySelector('strong').textContent
  expect(count('Approved')).toBe('2')
  expect(count('Pending')).toBe('1')
  expect(count('Declined')).toBe('0')
  fireEvent.click(screen.getByRole('tab', { name: 'Archives' }))
  expect(count('Approved')).toBe('2')
  expect(count('Pending')).toBe('0')
  expect(count('Declined')).toBe('1')
  select('Payment status', 'paid')
  expect(count('Declined')).toBe('1')
})

test('clients cannot access staff filters or trigger staff data requests', async () => {
  auth.user.publicMetadata.role = 'client'
  render(<MemoryRouter><SecretaryAppointmentsPage /></MemoryRouter>)
  expect(screen.getByText('Staff access only')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Appointment filters' })).toBeNull()
  expect(getAppointments).not.toHaveBeenCalled()
})

test('To date defaults to today in both tabs and can be changed', async () => {
  const today = localDate()
  getAppointments.mockResolvedValue([
    appointment('Today request', today, 'pending'),
    appointment('Future request', '2099-08-06', 'pending'),
    appointment('Past decline', '2000-08-06', 'declined'),
    appointment('Future decline', '2099-08-06', 'declined'),
  ])
  await open(null)
  expect(screen.getByLabelText('To date').value).toBe(today)
  expect(names()).toEqual(['Today request'])
  select('From date', today)
  expect(names()).toEqual(['Today request'])
  select('To date', '2099-12-31')
  expect(names()).toEqual(['Future request', 'Today request'])
  fireEvent.click(screen.getByRole('tab', { name: 'Archives' }))
  expect(screen.getByLabelText('To date').value).toBe('2099-12-31')
  expect(names()).toEqual(['Future decline'])
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
  expect(screen.getByLabelText('To date').value).toBe(today)
  expect(names()).toEqual(['Past decline'])
  fireEvent.click(screen.getByRole('tab', { name: 'Appointments' }))
  expect(screen.getByLabelText('To date').value).toBe(today)
  expect(names()).toEqual(['Today request'])
})

test('clearing To date restores today instead of applying an open-ended range', async () => {
  await open()
  select('To date', '')
  expect(screen.getByLabelText('To date').value).toBe(localDate())
  expect(names()).toEqual([])
})
