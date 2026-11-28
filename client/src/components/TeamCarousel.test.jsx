// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import TeamCarousel from './TeamCarousel'

afterEach(() => { cleanup(); vi.restoreAllMocks() })
const doctor = (id, extra = {}) => ({ id: String(id), name: `Doctor ${id}`, services: ['Cleaning'], yearsOfExperience: 1, ...extra })
const open = doctors => render(<MemoryRouter><TeamCarousel doctors={doctors}/></MemoryRouter>)

test('navigates a roster of 25 doctors and stops at either end', () => {
  const scrollTo = vi.fn()
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: scrollTo })
  open(Array.from({ length: 25 }, (_, index) => doctor(index)))
  expect(screen.getByRole('button', { name: 'Previous dentist' }).disabled).toBe(true)
  for (let index = 1; index < 25; index++) fireEvent.click(screen.getByRole('button', { name: 'Next dentist' }))
  expect(screen.getByText('25', { selector: 'strong' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Next dentist' }).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Previous dentist' }))
  expect(screen.getByText('24', { selector: 'strong' })).toBeTruthy()
  expect(scrollTo).toHaveBeenCalledTimes(25)
})

test('uses the same photo fallback for missing and broken images', () => {
  open([doctor(1), doctor(2, { profileImageUrl: '/broken.jpg', yearsOfExperience: 0 })])
  fireEvent.error(screen.getByRole('img', { name: 'Doctor 2' }))
  expect(screen.getByRole('img', { name: 'Doctor 1 profile photo' })).toBeTruthy()
  expect(screen.getByRole('img', { name: 'Doctor 2 profile photo' })).toBeTruthy()
  expect(screen.getByText('Trainee')).toBeTruthy()
  expect(screen.getByText('1 year of experience')).toBeTruthy()
  expect(screen.getAllByRole('link', { name: 'Book appointment' })[0].getAttribute('href')).toBeTruthy()
})

test('updates the selected card after a swipe or scroll', () => {
  const { container } = open([doctor(1), doctor(2), doctor(3)])
  const track = container.querySelector('.team-carousel-track')
  Object.defineProperty(track, 'clientWidth', { value: 300 })
  Array.from(track.children).forEach((slide, index) => {
    Object.defineProperty(slide, 'offsetLeft', { value: 20 + index * 272 })
    Object.defineProperty(slide, 'offsetWidth', { value: 260 })
  })
  track.scrollLeft = 544
  fireEvent.scroll(track)
  expect(screen.getByText('3', { selector: 'strong' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Next dentist' }).disabled).toBe(true)
})
