import { afterEach, expect, test, vi } from 'vitest'
import { createDoctor } from './doctorsApi'

afterEach(() => vi.unstubAllGlobals())

test('keeps helpful validation messages without showing reference IDs', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: false, status: 409,
    json: async () => ({ error: 'A doctor with this license already exists.', requestId: 'request-123' }),
  }))
  await expect(createDoctor(async () => 'token', {})).rejects.toMatchObject({
    message: 'A doctor with this license already exists.', requestId: 'request-123',
  })
})

test('hides technical failures and keeps the reference available for diagnostics', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: false, status: 503,
    json: async () => ({ error: 'A required database update has not been applied.', requestId: 'request-123' }),
  }))
  await expect(createDoctor(async () => 'token', {})).rejects.toMatchObject({
    message: 'Something went wrong on our side. Please try again in a few minutes. If it keeps happening, contact support.', status: 503, requestId: 'request-123',
  })
})

test.each(['Server error', undefined])('replaces unhelpful server errors (%s)', async error => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({ error }) }))
  await expect(createDoctor(async () => 'token', {})).rejects.toThrow('Please try again in a few minutes')
})

test('handles non-JSON gateway errors', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 502, json: async () => { throw new Error('Invalid JSON') } }))
  await expect(createDoctor(async () => 'token', {})).rejects.toThrow('Something went wrong on our side')
})

test('gives a connection recovery step without encouraging duplicate saves', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  await expect(createDoctor(async () => 'token', {})).rejects.toThrow('check the doctors directory')
})
