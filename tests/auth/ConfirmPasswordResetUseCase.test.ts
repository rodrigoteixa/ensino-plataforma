import { describe, it, expect, vi } from 'vitest'
import { ConfirmPasswordResetUseCase } from '~/server/modules/auth/application/use-cases/ConfirmPasswordResetUseCase'
import { FakeUserRepository, FakePasswordResetRepository, makeUser, makeReset } from '../setup'

const EMAIL = 'alice@example.com'
const NEW_PASSWORD = 'brand-new-secret'

// Deterministic fake hasher so the test can assert the stored hash shape.
function makeFakeHasher() {
  return vi.fn(async (pw: string) => `hashed:${pw}`)
}

describe('ConfirmPasswordResetUseCase', () => {
  it('with a VALID, unexpired, unused token: updates the password, marks the token used, returns ok', async () => {
    const user = makeUser({ email: EMAIL, passwordHash: 'hashed:old-password' })
    const users = new FakeUserRepository([user])
    const resets = new FakePasswordResetRepository([
      makeReset({ email: EMAIL, token: 'valid-token' }),
    ])
    const hasher = makeFakeHasher()
    const useCase = new ConfirmPasswordResetUseCase(users, resets, hasher)

    const result = await useCase.execute({ token: 'valid-token', newPassword: NEW_PASSWORD })

    expect(result.success).toBe(true)
    expect(hasher).toHaveBeenCalledWith(NEW_PASSWORD)
    // Password was updated to the freshly hashed value.
    expect((await users.findByEmail(EMAIL))!.passwordHash).toBe(`hashed:${NEW_PASSWORD}`)
    // Token is now consumed (single-use).
    expect((await resets.findByToken('valid-token'))!.usedAt).not.toBeNull()
  })

  it('rejects an EXPIRED token with RESET_TOKEN_INVALID and does NOT change the password', async () => {
    const user = makeUser({ email: EMAIL, passwordHash: 'hashed:old-password' })
    const users = new FakeUserRepository([user])
    const resets = new FakePasswordResetRepository([
      makeReset({ email: EMAIL, token: 'expired-token', expiresAt: new Date(Date.now() - 1000) }),
    ])
    const hasher = makeFakeHasher()
    const useCase = new ConfirmPasswordResetUseCase(users, resets, hasher)

    const result = await useCase.execute({ token: 'expired-token', newPassword: NEW_PASSWORD })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.code).toBe('RESET_TOKEN_INVALID')
      expect(result.error.kind).toBe('UNAUTHORIZED')
    }
    expect(hasher).not.toHaveBeenCalled()
    expect((await users.findByEmail(EMAIL))!.passwordHash).toBe('hashed:old-password')
  })

  it('rejects an ALREADY-USED token with RESET_TOKEN_INVALID (single-use enforcement)', async () => {
    const user = makeUser({ email: EMAIL, passwordHash: 'hashed:old-password' })
    const users = new FakeUserRepository([user])
    const resets = new FakePasswordResetRepository([
      makeReset({ email: EMAIL, token: 'used-token', usedAt: new Date(Date.now() - 5000) }),
    ])
    const useCase = new ConfirmPasswordResetUseCase(users, resets, makeFakeHasher())

    const result = await useCase.execute({ token: 'used-token', newPassword: NEW_PASSWORD })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.code).toBe('RESET_TOKEN_INVALID')
    }
    expect((await users.findByEmail(EMAIL))!.passwordHash).toBe('hashed:old-password')
  })

  it('a token cannot be REUSED after a successful reset (consumed -> second attempt fails)', async () => {
    const user = makeUser({ email: EMAIL, passwordHash: 'hashed:old-password' })
    const users = new FakeUserRepository([user])
    const resets = new FakePasswordResetRepository([makeReset({ email: EMAIL, token: 'one-shot' })])
    const useCase = new ConfirmPasswordResetUseCase(users, resets, makeFakeHasher())

    const first = await useCase.execute({ token: 'one-shot', newPassword: NEW_PASSWORD })
    const second = await useCase.execute({ token: 'one-shot', newPassword: 'another-password' })

    expect(first.success).toBe(true)
    expect(second.success).toBe(false)
    if (!second.success) {
      expect(second.error.code).toBe('RESET_TOKEN_INVALID')
    }
    // Password reflects the FIRST reset only — the replay did not take effect.
    expect((await users.findByEmail(EMAIL))!.passwordHash).toBe(`hashed:${NEW_PASSWORD}`)
  })

  it('rejects a SHORT new password (<8) with PASSWORD_TOO_SHORT and does NOT consume the token', async () => {
    const user = makeUser({ email: EMAIL, passwordHash: 'hashed:old-password' })
    const users = new FakeUserRepository([user])
    const resets = new FakePasswordResetRepository([makeReset({ email: EMAIL, token: 'valid-token' })])
    const hasher = makeFakeHasher()
    const useCase = new ConfirmPasswordResetUseCase(users, resets, hasher)

    const result = await useCase.execute({ token: 'valid-token', newPassword: 'short' })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.code).toBe('PASSWORD_TOO_SHORT')
      expect(result.error.kind).toBe('VALIDATION')
    }
    expect(hasher).not.toHaveBeenCalled()
    // Token still unused — the user can retry with a valid password.
    expect((await resets.findByToken('valid-token'))!.usedAt).toBeNull()
  })

  it('rejects a MISSING/unknown token with RESET_TOKEN_INVALID', async () => {
    const users = new FakeUserRepository([makeUser({ email: EMAIL })])
    const resets = new FakePasswordResetRepository()
    const useCase = new ConfirmPasswordResetUseCase(users, resets, makeFakeHasher())

    const result = await useCase.execute({ token: 'does-not-exist', newPassword: NEW_PASSWORD })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.code).toBe('RESET_TOKEN_INVALID')
    }
  })
})
