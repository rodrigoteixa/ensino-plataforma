import { describe, it, expect, vi } from 'vitest'
import { LoginUseCase } from '~/server/modules/auth/application/use-cases/LoginUseCase'
import { LogoutUseCase } from '~/server/modules/auth/application/use-cases/LogoutUseCase'
import { FakeUserRepository, FakeSessionRepository, makeUser } from '../setup'

// A registered user whose stored hash is the deterministic `hashed:<pw>` shape.
// The fake verifier below treats `hashed:<pw>` as the correct hash for `<pw>`.
const CORRECT_PASSWORD = 'supersecret'
const STORED_HASH = `hashed:${CORRECT_PASSWORD}`

// Deterministic fake verifier: a candidate is valid iff `hashed:<candidate>`
// equals the stored hash. The dummy-hash branch (unknown email) never matches.
function makeFakeVerifier() {
  return vi.fn(async (hashed: string, candidate: string) => hashed === `hashed:${candidate}`)
}

describe('LoginUseCase', () => {
  it('on correct email+password returns ok with a FRESH session token (session fixation prevented)', async () => {
    const users = new FakeUserRepository([makeUser({ email: 'alice@example.com', passwordHash: STORED_HASH })])
    const sessions = new FakeSessionRepository()
    const verify = makeFakeVerifier()
    const useCase = new LoginUseCase(users, sessions, verify)

    const result = await useCase.execute({
      email: 'alice@example.com',
      password: CORRECT_PASSWORD,
      rememberMe: false,
      scope: null,
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.sessionToken).toBeTruthy()
      expect(result.data.userId).toBeTruthy()
    }
    // A fresh session was created bound to the user (no pre-auth token reuse).
    expect(sessions.created).toHaveLength(1)
    expect(sessions.created[0]!.token).toBe(result.success ? result.data.sessionToken : '')
    expect(verify).toHaveBeenCalledWith(STORED_HASH, CORRECT_PASSWORD)
  })

  it('uses a longer expiry when rememberMe is true (~30d vs ~7d)', async () => {
    const users = new FakeUserRepository([makeUser({ email: 'alice@example.com', passwordHash: STORED_HASH })])
    const remembered = new FakeSessionRepository()
    const plain = new FakeSessionRepository()
    const useCase30 = new LoginUseCase(users, remembered, makeFakeVerifier())
    const useCase7 = new LoginUseCase(users, plain, makeFakeVerifier())

    await useCase30.execute({ email: 'alice@example.com', password: CORRECT_PASSWORD, rememberMe: true, scope: null })
    await useCase7.execute({ email: 'alice@example.com', password: CORRECT_PASSWORD, rememberMe: false, scope: null })

    const remMs = remembered.created[0]!.expiresAt.getTime() - Date.now()
    const plainMs = plain.created[0]!.expiresAt.getTime() - Date.now()
    expect(remMs).toBeGreaterThan(plainMs)
    // ~30d should be clearly larger than ~7d.
    expect(remMs).toBeGreaterThan(20 * 24 * 60 * 60 * 1000)
    expect(plainMs).toBeLessThan(10 * 24 * 60 * 60 * 1000)
  })

  it('on wrong password returns UNAUTHORIZED/INVALID_CREDENTIALS and creates no session', async () => {
    const users = new FakeUserRepository([makeUser({ email: 'alice@example.com', passwordHash: STORED_HASH })])
    const sessions = new FakeSessionRepository()
    const verify = makeFakeVerifier()
    const useCase = new LoginUseCase(users, sessions, verify)

    const result = await useCase.execute({
      email: 'alice@example.com',
      password: 'wrong-password',
      rememberMe: false,
      scope: null,
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.code).toBe('INVALID_CREDENTIALS')
      expect(result.error.kind).toBe('UNAUTHORIZED')
    }
    expect(sessions.created).toHaveLength(0)
    expect(verify).toHaveBeenCalledWith(STORED_HASH, 'wrong-password')
  })

  it('on unknown email STILL runs the verifier (against a dummy hash) then returns UNAUTHORIZED (no enumeration)', async () => {
    const users = new FakeUserRepository() // empty — email is unknown
    const sessions = new FakeSessionRepository()
    const verify = makeFakeVerifier()
    const useCase = new LoginUseCase(users, sessions, verify)

    const result = await useCase.execute({
      email: 'ghost@example.com',
      password: 'whatever',
      rememberMe: false,
      scope: null,
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      // Identical error to the wrong-password case (no enumeration via error code).
      expect(result.error.code).toBe('INVALID_CREDENTIALS')
      expect(result.error.kind).toBe('UNAUTHORIZED')
    }
    // The verifier MUST have been called (timing equalization) — assert the dummy
    // hash was used and it was NOT the stored real hash.
    expect(verify).toHaveBeenCalledTimes(1)
    const [hashArg, candidateArg] = verify.mock.calls[0]!
    expect(typeof hashArg).toBe('string')
    expect(hashArg.startsWith('$argon2id$')).toBe(true)
    expect(candidateArg).toBe('whatever')
    expect(sessions.created).toHaveLength(0)
  })
})

describe('LogoutUseCase', () => {
  it('deletes the session token server-side and returns ok', async () => {
    const sessions = new FakeSessionRepository()
    await sessions.create({ userId: 'u1', token: 'tok-123', scope: null, expiresAt: new Date(Date.now() + 1000) })
    const deleteSpy = vi.spyOn(sessions, 'deleteByToken')
    const useCase = new LogoutUseCase(sessions)

    const result = await useCase.execute('tok-123')

    expect(result.success).toBe(true)
    expect(deleteSpy).toHaveBeenCalledWith('tok-123')
    // The token is gone server-side.
    expect(await sessions.findByToken('tok-123')).toBeNull()
  })
})
