// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import PatientDetailsPage from './PatientDetailsPage'
import { getAppointments, getProfiles } from '../lib/recordsApi'

const auth = vi.hoisted(() => ({ user: { id: 'client-a', publicMetadata: {} }, getToken: vi.fn() }))
vi.mock('@clerk/clerk-react', () => ({ useAuth: () => ({ getToken: auth.getToken }), useUser: () => ({ user: auth.user, isLoaded: true }) }))
vi.mock('../lib/recordsApi', () => ({ getAppointments: vi.fn(), getProfiles: vi.fn(), createProfile: vi.fn(), updateProfile: vi.fn(), deleteProfilePicture: vi.fn(), uploadProfilePicture: vi.fn() }))
beforeEach(() => {
  auth.user = { id: 'client-a', publicMetadata: {} }
  getProfiles.mockResolvedValue([
    { id: 'mine', userId: 'client-a', firstName: 'My', lastName: 'Profile' },
    { id: 'other', userId: 'client-b', firstName: 'Private', lastName: 'Patient', email: 'private@example.test' },
  ])
  getAppointments.mockResolvedValue([])
})
afterEach(cleanup)
const page = (url = '/my-profile') => <MemoryRouter initialEntries={[url]}><Routes><Route path="/my-profile" element={<PatientDetailsPage />} /><Route path="/patients/:profileId" element={<PatientDetailsPage />} /></Routes></MemoryRouter>

test('client profile selector excludes other patients', async () => {
  render(page())
  expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeTruthy()
  expect(screen.queryByRole('option', { name: 'Private Patient' })).toBeNull()
  expect(screen.queryByText('private@example.test')).toBeNull()
})

test('a direct URL cannot display another patient profile', async () => {
  render(page('/patients/other'))
  expect(await screen.findByText('Patient profile not found')).toBeTruthy()
  expect(screen.queryByText('private@example.test')).toBeNull()
})

test('account switching clears previously visible patient details', async () => {
  const view = render(page())
  expect(await screen.findByRole('heading', { name: 'My Profile' })).toBeTruthy()
  getProfiles.mockReturnValue(new Promise(() => {}))
  auth.user = { id: 'client-b', publicMetadata: {} }
  view.rerender(page())
  expect(screen.queryByRole('heading', { name: 'My Profile' })).toBeNull()
})
