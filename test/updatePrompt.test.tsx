// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'

const state = { needRefresh: true }
const setNeedRefresh = vi.fn((v: boolean) => (state.needRefresh = v))
const updateServiceWorker = vi.fn()
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [state.needRefresh, setNeedRefresh],
    offlineReady: [false, vi.fn()],
    updateServiceWorker,
  }),
}))

beforeAll(() => {
  // jsdom lacks matchMedia, which the toaster reads.
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
})
afterEach(cleanup)

describe('UpdatePrompt', () => {
  test('shows a toast with Reload and Later when a new version is waiting', async () => {
    const { UpdatePrompt } = await import('../src/ui/UpdatePrompt')
    render(<UpdatePrompt />)
    expect(await screen.findByText('A new version is available.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Later' }))
    await act(async () => {})
    expect(setNeedRefresh).toHaveBeenCalledWith(false)
  })

  test('Reload activates the new service worker', async () => {
    state.needRefresh = true
    const { UpdatePrompt } = await import('../src/ui/UpdatePrompt')
    render(<UpdatePrompt />)
    fireEvent.click(await screen.findByRole('button', { name: 'Reload' }))
    expect(updateServiceWorker).toHaveBeenCalledWith(true)
  })
})
