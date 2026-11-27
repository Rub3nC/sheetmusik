// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import {
  centredScrollTop,
  clampZoom,
  minZoom,
  staffBand,
  svgHeightFor,
  ZOOM_MAX,
} from '../src/score/zoom'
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
