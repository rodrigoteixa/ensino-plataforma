// INFRA-01 — subdomain host resolution.
// Covers the PURE parseHost classifier (apex, www-apex, reserved, store, port
// stripping) and the resolveProducer decision (anchor on apex, producer on known
// slug, 404 outcome on unknown slug) against a fake repo — NO live DB, NO h3 event.
import { describe, it, expect } from 'vitest'
import {
  parseHost,
  resolveProducer,
  RESERVED_SUBDOMAINS,
} from '~/server/utils/subdomain'
import { FakeProducerRepository, makeProducer } from '../setup'

const BASE = 'lvh.me:3000'

describe('parseHost (pure classifier)', () => {
  it('classifies the apex domain as apex', () => {
    expect(parseHost('lvh.me:3000', BASE)).toEqual({ kind: 'apex' })
  })

  it('classifies www.<base> as apex (D-04)', () => {
    expect(parseHost('www.lvh.me:3000', BASE)).toEqual({ kind: 'apex' })
  })

  it('classifies reserved subdomains as reserved (D-05)', () => {
    expect(parseHost('admin.lvh.me:3000', BASE)).toEqual({ kind: 'reserved', slug: 'admin' })
    expect(parseHost('api.lvh.me:3000', BASE)).toEqual({ kind: 'reserved', slug: 'api' })
  })

  it('classifies a store subdomain as store with its slug', () => {
    expect(parseHost('loja-x.lvh.me:3000', BASE)).toEqual({ kind: 'store', slug: 'loja-x' })
  })

  it('strips the port from BOTH host and base domain before comparing (Pitfall 3)', () => {
    // host with port, base without port
    expect(parseHost('loja-x.lvh.me:3000', 'lvh.me')).toEqual({ kind: 'store', slug: 'loja-x' })
    // host without port, base with port
    expect(parseHost('lvh.me', 'lvh.me:3000')).toEqual({ kind: 'apex' })
  })

  it('is case-insensitive on the host', () => {
    expect(parseHost('LOJA-X.LVH.ME:3000', BASE)).toEqual({ kind: 'store', slug: 'loja-x' })
  })

  it('uses only the first label as the store slug for multi-level hosts', () => {
    expect(parseHost('a.b.lvh.me:3000', BASE)).toEqual({ kind: 'store', slug: 'a' })
  })

  it('treats a foreign host (not under the base domain) as apex', () => {
    expect(parseHost('evil.example.com', BASE)).toEqual({ kind: 'apex' })
  })

  it('RESERVED_SUBDOMAINS contains exactly the D-05 list', () => {
    expect([...RESERVED_SUBDOMAINS].sort()).toEqual(
      ['admin', 'api', 'app', 'assets', 'auth', 'cdn', 'mail', 'static', 'www'].sort(),
    )
  })
})

describe('resolveProducer (decision over a fake repo)', () => {
  const anchor = makeProducer({ slug: 'portugues-de-elite', isAnchor: true })
  const store = makeProducer({ slug: 'loja-x', isAnchor: false })
  const repo = new FakeProducerRepository([anchor, store])

  it('apex → resolves the anchor producer (D-04), flagged viaApex', async () => {
    const outcome = await resolveProducer('lvh.me:3000', BASE, repo)
    expect(outcome).toEqual({ kind: 'producer', producer: anchor, viaApex: true })
  })

  it('known slug → injects the matching producer (not viaApex)', async () => {
    const outcome = await resolveProducer('loja-x.lvh.me:3000', BASE, repo)
    expect(outcome).toEqual({ kind: 'producer', producer: store, viaApex: false })
  })

  it('unknown slug → not-found (middleware maps this to a 404)', async () => {
    const outcome = await resolveProducer('nope.lvh.me:3000', BASE, repo)
    expect(outcome).toEqual({ kind: 'not-found', slug: 'nope' })
  })

  it('reserved subdomain → bypass (no producer lookup, no context)', async () => {
    const outcome = await resolveProducer('admin.lvh.me:3000', BASE, repo)
    expect(outcome).toEqual({ kind: 'reserved' })
  })

  it('apex with no anchor seeded → apex-no-anchor (placeholder, not a 404)', async () => {
    const emptyRepo = new FakeProducerRepository([store]) // no anchor
    const outcome = await resolveProducer('lvh.me:3000', BASE, emptyRepo)
    expect(outcome).toEqual({ kind: 'apex-no-anchor' })
  })
})
