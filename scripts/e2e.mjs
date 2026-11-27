// Runs the headless browser checks against a fresh production build.
// Usage: npm run e2e   (builds first; screenshots go to $E2E_SHOTS or the OS temp dir)
import { spawn, execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs'

const port = 4183
const base = `http://localhost:${port}/`
const shots = process.env.E2E_SHOTS ?? fs.mkdtempSync(path.join(os.tmpdir(), 'sheetmusik-e2e-'))
const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], {
  stdio: 'ignore',
})
try {
  let ready = false
  for (let i = 0; i < 75 && !ready; i++) {
    try {
      ready = (await fetch(base)).ok
    } catch {
      await new Promise((r) => setTimeout(r, 200))
    }
  }
  if (!ready)
    throw new Error(`Preview server did not start on ${base} (is another "vite preview" running?)`)
  for (const script of ['smoke.mjs', 'follow-check.mjs', 'offline-check.mjs']) {
    console.log(`\n# ${script}`)
    execFileSync('node', [path.join('scripts', script), base, shots], { stdio: 'inherit' })
  }
  console.log(`\nAll browser checks passed. Screenshots: ${shots}`)
} finally {
  server.kill()
}
