// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BookedPage from './BookedPage'
import { getAppointments, getServices } from '../lib/recordsApi'

const auth = vi.hoisted(() => ({ user: { id: 'client-a', publicMetadata: {} }, getToken: vi.fn() }))
vi.mock('@clerk/clerk-react', () => ({ useAuth: () => ({ getToken: auth.getToken }), useUser: () => ({ user: auth.user, isLoaded: true }) }))
vi.mock('../lib/recordsApi', () => ({ getAppointments: vi.fn(), getServices: vi.fn(), deleteAppointment: vi.fn() }))
vi.mock('./SecretaryAppointmentsPage', () => ({ default: () => <div>Staff appointments</div> }))
beforeEach(() => {
  auth.user = { id: 'client-a', publicMetadata: {} }
  getServices.mockResolvedValue([])
  getAppointments.mockResolvedValue([
    { id: 'mine', userId: 'client-a', name: 'My Appointment', date: '2099-12-01', time: '10:00', status: 'approved' },
    { id: 'other', userId: 'client-b', name: 'Other Patient', date: '2099-12-01', time: '11:00', status: 'approved' },
    { id: 'archive', userId: 'client-a', name: 'My Archive', date: '2020-01-01', time: '10:00', status: 'approved' },
    { id: 'other-archive', userId: 'client-b', name: 'Other Archive', date: '2020-01-01', time: '11:00', status: 'approved' },
  ])
})
afterEach(cleanup)
const page = () => <MemoryRouter><BookedPage /></MemoryRouter>

test('clients cannot see other patients in active appointments or archives', async () => {
  render(page())
  expect(await screen.findByText('My Appointment')).toBeTruthy()
  expect(screen.queryByText('Other Patient')).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Archives' }))
  expect(screen.getByText('My Archive')).toBeTruthy()
  expect(screen.queryByText('Other Archive')).toBeNull()
})

test('switching accounts removes previous records while the next request is pending', async () => {
  const view = render(page())
  expect(await screen.findByText('My Appointment')).toBeTruthy()
  getAppointments.mockReturnValue(new Promise(() => {}))
  auth.user = { id: 'client-b', publicMetadata: {} }
  view.rerender(page())
  expect(screen.queryByText('My Appointment')).toBeNull()
})

test.each(['secretary', 'admin', 'superadmin'])('%s keeps access to the staff appointments page', (role) => {
  auth.user = { id: 'staff', publicMetadata: { role } }
  render(page())
  expect(screen.getByText('Staff appointments')).toBeTruthy()
})
