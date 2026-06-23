// Password hashing — argon2id via @node-rs/argon2 (D-08). Defaults are argon2id
// with OWASP-recommended parameters (memoryCost 19 MiB, timeCost 2, parallelism 1);
// no node-gyp, musl prebuilt binaries (Alpine-safe). 01-RESEARCH.md Pattern 5.
import { hash, verify } from '@node-rs/argon2'

export async function hashPassword(password: string): Promise<string> {
  return hash(password)
}

export async function verifyPassword(hashed: string, candidate: string): Promise<boolean> {
  return verify(hashed, candidate)
}
