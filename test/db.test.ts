import 'fake-indexeddb/auto'
import { describe, expect, test, vi } from 'vitest'
import { DEFAULT_SETTINGS, Library } from '../src/library/db'

let n = 0
const freshLibrary = () => new Library(`test-${n++}`)
const sample = (title: string) => ({
  title,
  fileName: `${title}.musicxml`,
  kind: 'xml' as const,
  data: '<xml/>',
})

describe('Library', () => {
  test('add, get and list without data', async () => {
    const lib = freshLibrary()
    const rec = await lib.add(sample('One'))
    expect(rec.settings).toEqual(DEFAULT_SETTINGS)
    expect((await lib.get(rec.id))?.data).toBe('<xml/>')
    const list = await lib.list()
    expect(list).toHaveLength(1)
    expect(list[0]).not.toHaveProperty('data')
  })

  test('list is ordered by most recently opened', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const lib = freshLibrary()
    vi.setSystemTime(1000)
    const a = await lib.add(sample('A'))
    vi.setSystemTime(2000)
    await lib.add(sample('B'))
    vi.setSystemTime(3000)
    await lib.open(a.id)
    expect((await lib.list()).map((s) => s.title)).toEqual(['A', 'B'])
    vi.useRealTimers()
  })

  test('delete removes the score', async () => {
    const lib = freshLibrary()
    const rec = await lib.add(sample('Gone'))
    await lib.delete(rec.id)
    expect(await lib.get(rec.id)).toBeUndefined()
    expect(await lib.list()).toEqual([])
  })

  test('settings persist and the saver debounces to the latest value', async () => {
    const lib = freshLibrary()
    const rec = await lib.add(sample('S'))
    const saver = lib.settingsSaver(rec.id, 50)
    saver.save({ tempoPct: 80, loop: null, showNames: false, zoom: 1 })
    saver.save({
      tempoPct: 70,
      loop: { startBar: 3, endBar: 6, enabled: true },
      showNames: true,
      zoom: 1.5,
    })
    await saver.flush()
    expect((await lib.get(rec.id))?.settings).toEqual({
      tempoPct: 70,
      loop: { startBar: 3, endBar: 6, enabled: true },
      showNames: true,
      zoom: 1.5,
    })
  })
})
