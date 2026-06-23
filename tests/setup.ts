// Shared unit-test fixtures: in-memory fake repositories implementing the
// auth ports. These let the application-layer use cases be tested with NO live
// database (01-RESEARCH.md Validation Architecture — fake repos for use-case tests).

import { createId } from '@paralleldrive/cuid2'
import type { IUserRepository } from '~/server/modules/auth/application/ports/IUserRepository'
import type { ISessionRepository } from '~/server/modules/auth/application/ports/ISessionRepository'
import type { UserEntity } from '~/server/modules/auth/domain/entities/User'
import type { IProducerRepository } from '~/server/modules/producer/application/ports/IProducerRepository'
import type { ProducerEntity } from '~/server/modules/producer/domain/entities/Producer'

export class FakeUserRepository implements IUserRepository {
  // Tracks the exact payload handed to create() so tests can assert the
  // mass-assignment allowlist (only name/email/passwordHash) and that the
  // password is hashed (not plaintext).
  public lastCreatePayload: { name: string; email: string; passwordHash: string } | null = null
  private byEmail = new Map<string, UserEntity>()
  private byId = new Map<string, UserEntity>()

  constructor(seed: UserEntity[] = []) {
    for (const u of seed) {
      this.byEmail.set(u.email.toLowerCase(), u)
      this.byId.set(u.id, u)
    }
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.byEmail.get(email.toLowerCase()) ?? null
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.byId.get(id) ?? null
  }

  async create(data: { name: string; email: string; passwordHash: string }): Promise<UserEntity> {
    this.lastCreatePayload = data
    const user: UserEntity = {
      id: createId(),
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      isPlatformAdmin: false,
    }
    this.byEmail.set(user.email.toLowerCase(), user)
    this.byId.set(user.id, user)
    return user
  }
}

export class FakeSessionRepository implements ISessionRepository {
  public created: Array<{ userId: string; token: string; scope: string | null; expiresAt: Date }> = []
  private byToken = new Map<string, { userId: string; scope: string | null; expiresAt: Date }>()

  async create(data: { userId: string; token: string; scope: string | null; expiresAt: Date }): Promise<void> {
    this.created.push(data)
    this.byToken.set(data.token, { userId: data.userId, scope: data.scope, expiresAt: data.expiresAt })
  }

  async findByToken(token: string): Promise<{ userId: string; scope: string | null; expiresAt: Date } | null> {
    return this.byToken.get(token) ?? null
  }

  async deleteByToken(token: string): Promise<void> {
    this.byToken.delete(token)
  }
}

export class FakeProducerRepository implements IProducerRepository {
  private bySlug = new Map<string, ProducerEntity>()

  constructor(seed: ProducerEntity[] = []) {
    for (const p of seed) this.bySlug.set(p.slug, p)
  }

  async findBySlug(slug: string): Promise<ProducerEntity | null> {
    return this.bySlug.get(slug) ?? null
  }

  async findAnchor(): Promise<ProducerEntity | null> {
    for (const p of this.bySlug.values()) {
      if (p.isAnchor) return p
    }
    return null
  }
}

/** Convenience factory for a seeded producer entity. */
export function makeProducer(overrides: Partial<ProducerEntity> = {}): ProducerEntity {
  return {
    id: createId(),
    name: 'Loja Exemplo',
    slug: 'loja-exemplo',
    isAnchor: false,
    status: 'APPROVED',
    ...overrides,
  }
}

/** Convenience factory for a seeded user entity (existing-email tests). */
export function makeUser(overrides: Partial<UserEntity> = {}): UserEntity {
  return {
    id: createId(),
    name: 'Existing User',
    email: 'existing@example.com',
    passwordHash: 'argon2-hash-placeholder',
    isPlatformAdmin: false,
    ...overrides,
  }
}
