import { describe, it, expect } from 'vitest'
import { RequestPasswordResetUseCase } from '~/server/modules/auth/application/use-cases/RequestPasswordResetUseCase'
import { FakeUserRepository, FakePasswordResetRepository, SpyEmailSender, makeUser } from '../setup'

const BASE_URL = 'https://lojax.lvh.me:3000'

describe('RequestPasswordResetUseCase', () => {
  it('on a KNOWN email creates a single-use ~1h token and sends the reset link via the port', async () => {
    const users = new FakeUserRepository([makeUser({ email: 'alice@example.com' })])
    const resets = new FakePasswordResetRepository()
    const email = new SpyEmailSender()
    const useCase = new RequestPasswordResetUseCase(users, resets, email)

    const before = Date.now()
    const result = await useCase.execute({ email: 'alice@example.com', baseUrl: BASE_URL })

    expect(result.success).toBe(true)

    // Exactly one token row was created, bound to the real email.
    expect(resets.created).toHaveLength(1)
    const row = resets.created[0]!
    expect(row.email).toBe('alice@example.com')
    expect(row.token).toBeTruthy()

    // Expiry is ~1 hour out (between 59 and 61 minutes from now).
    const ttlMs = row.expiresAt.getTime() - before
    expect(ttlMs).toBeGreaterThan(59 * 60 * 1000)
    expect(ttlMs).toBeLessThan(61 * 60 * 1000)

    // The email port was invoked exactly once with the confirm link carrying the token.
    expect(email.calls).toHaveLength(1)
    expect(email.calls[0]!.email).toBe('alice@example.com')
    expect(email.calls[0]!.resetLink).toBe(`${BASE_URL}/auth/reset/confirm?token=${row.token}`)
  })

  it('on an UNKNOWN email returns the SAME ok result, creates NO row and sends NO mail (no enumeration)', async () => {
    const users = new FakeUserRepository() // empty — email is unknown
    const resets = new FakePasswordResetRepository()
    const email = new SpyEmailSender()
    const useCase = new RequestPasswordResetUseCase(users, resets, email)

    const result = await useCase.execute({ email: 'ghost@example.com', baseUrl: BASE_URL })

    // Identical success shape to the known-email path — the caller cannot tell
    // whether the account exists (T-04-01).
    expect(result.success).toBe(true)
    // ...but nothing was persisted or sent.
    expect(resets.created).toHaveLength(0)
    expect(email.calls).toHaveLength(0)
  })

  it('does not throw for an unknown email (the request must never error on a missing account)', async () => {
    const users = new FakeUserRepository()
    const resets = new FakePasswordResetRepository()
    const email = new SpyEmailSender()
    const useCase = new RequestPasswordResetUseCase(users, resets, email)

    await expect(
      useCase.execute({ email: 'nobody@example.com', baseUrl: BASE_URL }),
    ).resolves.toMatchObject({ success: true })
  })

  it('generates distinct tokens across requests (random, not sequential)', async () => {
    const users = new FakeUserRepository([makeUser({ email: 'alice@example.com' })])
    const resets = new FakePasswordResetRepository()
    const email = new SpyEmailSender()
    const useCase = new RequestPasswordResetUseCase(users, resets, email)

    await useCase.execute({ email: 'alice@example.com', baseUrl: BASE_URL })
    await useCase.execute({ email: 'alice@example.com', baseUrl: BASE_URL })

    expect(resets.created).toHaveLength(2)
    expect(resets.created[0]!.token).not.toBe(resets.created[1]!.token)
  })

  it('strips a trailing slash from baseUrl when building the link', async () => {
    const users = new FakeUserRepository([makeUser({ email: 'alice@example.com' })])
    const resets = new FakePasswordResetRepository()
    const email = new SpyEmailSender()
    const useCase = new RequestPasswordResetUseCase(users, resets, email)

    await useCase.execute({ email: 'alice@example.com', baseUrl: `${BASE_URL}/` })

    expect(email.calls[0]!.resetLink.startsWith(`${BASE_URL}/auth/reset/confirm?token=`)).toBe(true)
    expect(email.calls[0]!.resetLink).not.toContain('//auth/reset')
  })
})
