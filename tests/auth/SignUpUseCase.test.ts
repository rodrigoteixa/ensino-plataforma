import { describe, it, expect } from 'vitest'
import { SignUpUseCase } from '~/server/modules/auth/application/use-cases/SignUpUseCase'
import { resultToResponse } from '~/server/shared/errors'
import { err } from '~/server/shared/result'
import { FakeUserRepository, FakeSessionRepository, makeUser } from '../setup'

// A deterministic fake hasher so we can assert the password is hashed (not
// plaintext) without invoking argon2.
const fakeHash = async (plain: string) => `hashed:${plain}`

describe('SignUpUseCase', () => {
  it('rejects a password shorter than 8 chars with VALIDATION/PASSWORD_TOO_SHORT', async () => {
    const users = new FakeUserRepository()
    const sessions = new FakeSessionRepository()
    const useCase = new SignUpUseCase(users, sessions, fakeHash)

    const result = await useCase.execute({ name: 'A', email: 'a@example.com', password: 'short', scope: null })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.code).toBe('PASSWORD_TOO_SHORT')
      expect(result.error.kind).toBe('VALIDATION')
    }
    // No user or session should have been created.
    expect(users.lastCreatePayload).toBeNull()
    expect(sessions.created).toHaveLength(0)
  })

  it('rejects an already-registered email with CONFLICT/EMAIL_TAKEN', async () => {
    const users = new FakeUserRepository([makeUser({ email: 'taken@example.com' })])
    const sessions = new FakeSessionRepository()
    const useCase = new SignUpUseCase(users, sessions, fakeHash)

    const result = await useCase.execute({
      name: 'B',
      email: 'taken@example.com',
      password: 'longenough',
      scope: null,
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.code).toBe('EMAIL_TAKEN')
      expect(result.error.kind).toBe('CONFLICT')
    }
    expect(sessions.created).toHaveLength(0)
  })

  it('on valid input creates the user (with a HASHED password) and a session, returning ok', async () => {
    const users = new FakeUserRepository()
    const sessions = new FakeSessionRepository()
    const useCase = new SignUpUseCase(users, sessions, fakeHash)

    const result = await useCase.execute({
      name: 'Carol',
      email: 'carol@example.com',
      password: 'supersecret',
      scope: null,
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.userId).toBeTruthy()
      expect(result.data.sessionToken).toBeTruthy()
    }
    // Password handed to the repo is hashed, NOT the plaintext.
    expect(users.lastCreatePayload?.passwordHash).toBe('hashed:supersecret')
    expect(users.lastCreatePayload?.passwordHash).not.toBe('supersecret')
    // A session was created bound to the new user.
    expect(sessions.created).toHaveLength(1)
    expect(sessions.created[0]!.userId).toBe(result.success ? result.data.userId : '')
  })

  it('only passes name/email/passwordHash to the repo (mass-assignment allowlist)', async () => {
    const users = new FakeUserRepository()
    const sessions = new FakeSessionRepository()
    const useCase = new SignUpUseCase(users, sessions, fakeHash)

    // Extra/hostile fields on the input must never reach the repo create payload.
    await useCase.execute({
      name: 'Dave',
      email: 'dave@example.com',
      password: 'longenough',
      scope: null,
      // @ts-expect-error — extra fields are intentionally not part of SignUpInput
      isPlatformAdmin: true,
      id: 'attacker-controlled-id',
    })

    expect(users.lastCreatePayload).not.toBeNull()
    expect(Object.keys(users.lastCreatePayload!).sort()).toEqual(['email', 'name', 'passwordHash'])
  })
})

describe('resultToResponse status mapping', () => {
  it('maps CONFLICT to HTTP 409', () => {
    expect.assertions(2)
    try {
      resultToResponse(err({ code: 'EMAIL_TAKEN', message: 'x', kind: 'CONFLICT' }))
    } catch (e: any) {
      expect(e.statusCode).toBe(409)
      expect(e.data.error.code).toBe('EMAIL_TAKEN')
    }
  })

  it('maps VALIDATION to HTTP 400', () => {
    expect.assertions(1)
    try {
      resultToResponse(err({ code: 'PASSWORD_TOO_SHORT', message: 'x', kind: 'VALIDATION' }))
    } catch (e: any) {
      expect(e.statusCode).toBe(400)
    }
  })
})
