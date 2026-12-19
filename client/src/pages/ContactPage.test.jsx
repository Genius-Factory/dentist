// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LocaleProvider, useLocale } from '../contexts/LocaleContext'
import ContactPage from './ContactPage'

vi.mock('@clerk/clerk-react', () => ({ useUser: () => ({ isLoaded: true }) }))
vi.mock('../lib/recordsApi', () => ({
  getPublicClinic: async () => ({ workingDays: [1, 3], openingTime: '08:00', closingTime: '17:00' }),
  getPublicServices: async () => [{ id: 1, name: 'Dental Checkup' }],
  sendContactMessage: vi.fn(),
}))

function SwitchLanguage() {
  const { setLanguage } = useLocale()
  return <button onClick={() => setLanguage('en')}>English</button>
}

afterEach(() => {
  cleanup()
  localStorage.clear()
})

test('Arabic contact details, service values and FAQ survive language switching', async () => {
  localStorage.setItem('language', 'ar')
  render(<MemoryRouter initialEntries={['/contact']}>
    <LocaleProvider><SwitchLanguage /><ContactPage /></LocaleProvider>
  </MemoryRouter>)
  expect(document.documentElement.dir).toBe('rtl')
  expect(document.title).toBe('تواصل معنا | عيادة الأسنان')
  expect((await screen.findByRole('option', { name: 'فحص الأسنان' })).value).toBe('Dental Checkup')
  expect(screen.getAllByText(/الاثنين، الأربعاء/).length).toBeGreaterThan(0)
  expect(screen.getByPlaceholderText(/كيف يمكننا مساعدتك/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'كيف أحجز موعدًا؟' }))
  expect(await screen.findByText(/اضغط على «احجز موعدًا»/)).toBeTruthy()
  fireEvent.click(screen.getByText('English'))
  expect(document.documentElement.dir).toBe('ltr')
  expect(screen.getByPlaceholderText(/How can we help/)).toBeTruthy()
  expect(screen.getByText('How do I book an appointment?')).toBeTruthy()
})
