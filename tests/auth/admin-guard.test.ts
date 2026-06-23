// AUTH-05 — super-admin route guard. Drives the pure assertAdmin guard against a
// fake user lookup (no live DB, no h3 event). The guard must 403 a non-admin and
// pass a platform admin; access is never trusted from a client flag (T-03-03).
import { describe, it, expect } from 'vitest'
import { assertAdmin } from '~/server/utils/requireAdmin'
import { FakeUserRepository, makeUser } from '../setup'

describe('assertAdmin (AUTH-05)', () => {
  it('throws 403 for a non-admin user', async () => {
    const user = makeUser({ isPlatformAdmin: false })
    const repo = new FakeUserRepository([user])
    await expect(assertAdmin({ userId: user.id }, repo)).rejects.toMatchObject({
      statusCode: 403,
    })
  })

  it('passes (returns the userId) for a platform admin', async () => {
    const admin = makeUser({ isPlatformAdmin: true })
    const repo = new FakeUserRepository([admin])
    await expect(assertAdmin({ userId: admin.id }, repo)).resolves.toBe(admin.id)
  })

  it('throws 401 when there is no session', async () => {
    const repo = new FakeUserRepository([])
    await expect(assertAdmin(undefined, repo)).rejects.toMatchObject({
      statusCode: 401,
    })
  })

  it('throws 403 when the session user no longer exists', async () => {
    const repo = new FakeUserRepository([])
    await expect(assertAdmin({ userId: 'ghost' }, repo)).rejects.toMatchObject({
      statusCode: 403,
    })
  })
})
