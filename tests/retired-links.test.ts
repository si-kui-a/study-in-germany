import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Official pages that were replaced. The weekly link check finds a new one; this keeps an old one
// from coming back through a copied entry.
const RETIRED = [
  'service.berlin.de/dienstleistung/120335/', // 2026-12-15: Abmeldung, now /356639/
]

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  )

describe('retired official links', () => {
  it('are not used anywhere under src/', () => {
    const hits = files('src')
      .filter((f) => /\.(tsx?|json)$/.test(f))
      .flatMap((f) => {
        const text = readFileSync(f, 'utf8')
        return RETIRED.filter((url) => text.includes(url)).map((url) => `${f}: ${url}`)
      })
    expect(hits).toEqual([])
  })
})
