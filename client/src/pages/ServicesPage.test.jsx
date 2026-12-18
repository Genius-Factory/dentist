// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ServicesPage from './ServicesPage'
import { getPublicServices } from '../lib/recordsApi'

const getToken = vi.hoisted(() => vi.fn())
vi.mock('@clerk/clerk-react', () => ({ useAuth: () => ({ getToken }) }))
vi.mock('../lib/recordsApi', () => ({ getPublicServices: vi.fn() }))
vi.mock('../components/ServiceCard', () => ({ default: ({ service }) => <article>{service.title}</article> }))
afterEach(() => { cleanup(); vi.clearAllMocks() })

const service = (id, name, category) => ({ id, name, category, status: 'active', duration: 30 })

test('filters by category and restores all services', async () => {
  getPublicServices.mockResolvedValue([
    service('1', 'Checkup', 'General Dentistry'),
    service('2', 'Whitening', 'Cosmetic'),
    { ...service('3', 'Old checkup', 'General Dentistry'), status: 'inactive' },
  ])
  render(<MemoryRouter><ServicesPage /></MemoryRouter>)
  await screen.findByText('Showing 2 services across all categories.')
  fireEvent.click(screen.getByRole('button', { name: 'General Dentistry' }))
  expect(screen.getByRole('button', { name: 'General Dentistry' }).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByText('Checkup')).toBeTruthy()
  expect(screen.queryByText('Whitening')).toBeNull()
  expect(screen.queryByText('Old checkup')).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('Showing 1 General Dentistry service.')
  fireEvent.click(screen.getByRole('button', { name: 'All Services' }))
  expect(screen.getByText('Whitening')).toBeTruthy()
})

test('hides redundant filters and messages for a single category', async () => {
  getPublicServices.mockResolvedValue([service('1', 'Checkup', 'General Dentistry')])
  render(<MemoryRouter><ServicesPage /></MemoryRouter>)
  await screen.findByText('Checkup')
  expect(screen.queryByRole('button', { name: 'General Dentistry' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'All Services' })).toBeNull()
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.getByText('Checkup')).toBeTruthy()
})

test('navigates services with arrows and keeps the counter in sync with swiping', async () => {
  getPublicServices.mockResolvedValue([
    service('1', 'Checkup', 'General Dentistry'),
    service('2', 'Whitening', 'Cosmetic'),
  ])
  render(<MemoryRouter><ServicesPage /></MemoryRouter>)
  const card = await screen.findByText('Checkup')
  const track = card.closest('.service-slide').parentElement
  Object.defineProperty(track.children[0], 'offsetLeft', { value: 0 })
  Object.defineProperty(track.children[1], 'offsetLeft', { value: 300 })
  track.scrollTo = vi.fn()
  const previous = screen.getByRole('button', { name: 'Previous service' })
  const next = screen.getByRole('button', { name: 'Next service' })
  expect(previous.disabled).toBe(true)
  fireEvent.click(next)
  expect(track.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ left: 300 }))
  expect(next.disabled).toBe(true)
  expect(track.parentElement.querySelector('[aria-live]').textContent).toBe('2 / 2')
  track.scrollLeft = 0
  fireEvent.scroll(track)
  expect(previous.disabled).toBe(true)
  expect(next.disabled).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Cosmetic' }))
  expect(screen.queryByRole('button', { name: 'Next service' })).toBeNull()
  expect(screen.getByText('Whitening')).toBeTruthy()
})
