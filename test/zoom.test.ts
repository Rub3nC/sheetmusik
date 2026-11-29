// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import {
  centredScrollTop,
  clampZoom,
  MAX_ABOVE_SPACES,
  minZoom,
  roomAbove,
  staffBand,
  svgHeightFor,
  ZOOM_MAX,
} from '../src/score/zoom'
import { marksAbove } from '../src/score/scoreDisplay'
import { loadFixture } from './helpers/verovio'

const svgOf = async (name: string) => {
  const div = document.createElement('div')
  div.innerHTML = (await loadFixture(name)).svg
  return div.querySelector('svg')!
}

describe('staffBand', () => {
  test('grand staff band lies inside the SVG and excludes far ledger-line notes', async () => {
    // Scales up to C7 put notes far above the treble staff, so the band must be well under the full height.
    const band = staffBand(await svgOf('long-scales.musicxml'))!
    expect(band.top).toBeGreaterThan(0.2)
    expect(band.bottom).toBeLessThanOrEqual(1)
    expect(band.bottom - band.top).toBeLessThan(0.8)
  })

  test('band for the reference piece is found', async () => {
    const band = staffBand(await svgOf('marriage-damour-1-4.musicxml'))!
    expect(band.bottom).toBeGreaterThan(band.top)
  })
})

describe('room above the staff for text and signs', () => {
  test('at least the default 3 spaces, grows with the marks, capped', () => {
    expect(roomAbove(0)).toBe(3)
    expect(roomAbove(2.9)).toBeCloseTo(3.2)
    expect(roomAbove(4.5)).toBeCloseTo(4.8) // D.S. al Coda stacked over To Coda
    expect(roomAbove(14)).toBe(MAX_ABOVE_SPACES) // a tall tempo mark doesn't shrink the staves further
  })

  test('more room above moves only the band top up', async () => {
    const svg = await svgOf('ds-al-coda.musicxml')
    const normal = staffBand(svg)!
    const roomy = staffBand(svg, 6)!
    expect(roomy.top).toBeLessThan(normal.top)
    expect(roomy.bottom).toBe(normal.bottom)
  })

  test('without layout (no rendered size) no marks are measured', async () => {
    expect(marksAbove(await svgOf('ds-al-coda.musicxml'))).toBe(0)
  })
})

describe('zoom maths', () => {
  const band = { top: 0.4, bottom: 0.9 } // staves are half the SVG height

  test('zoom 1 makes the band fill the area', () => {
    expect(svgHeightFor(200, band, 1) * (band.bottom - band.top)).toBeCloseTo(200)
  })

  test('minimum zoom fits the whole SVG; maximum is capped', () => {
    expect(minZoom(band)).toBe(0.5)
    expect(svgHeightFor(200, band, 0.1)).toBeCloseTo(200)
    expect(clampZoom(10, band)).toBe(ZOOM_MAX)
  })

  test('centredScrollTop puts the band in the middle', () => {
    const h = svgHeightFor(200, band, 1) // 400
    expect(centredScrollTop(200, h, band)).toBeCloseTo(160) // band top
    const h2 = svgHeightFor(200, band, 2) // 800, band 400 tall
    expect(centredScrollTop(200, h2, band)).toBeCloseTo(0.4 * 800 + 100)
  })
})
