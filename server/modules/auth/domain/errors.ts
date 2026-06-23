// Auth-specific typed errors. Each factory returns an AppError (D-15) with a
// stable `code` and an HTTP-mappable `kind`. Domain/application layers return
// these via err(...) instead of throwing.
import type { AppError } from '../../../shared/result'

export const AuthErrors = {
  passwordTooShort: (): AppError => ({
    code: 'PASSWORD_TOO_SHORT',
    message: 'Password must be at least 8 characters',
    kind: 'VALIDATION',
  }),
  emailTaken: (): AppError => ({
    code: 'EMAIL_TAKEN',
    message: 'Email already registered',
    kind: 'CONFLICT',
  }),
  invalidCredentials: (): AppError => ({
    code: 'INVALID_CREDENTIALS',
    message: 'Invalid email or password',
    kind: 'UNAUTHORIZED',
  }),
  resetTokenInvalid: (): AppError => ({
    // Single, opaque error for missing/expired/used tokens — does NOT reveal
    // which condition failed (no oracle for token state, threat T-04-02).
    code: 'RESET_TOKEN_INVALID',
    message: 'This password reset link is invalid or has expired',
    kind: 'UNAUTHORIZED',
  }),
  notAuthenticated: (): AppError => ({
    code: 'NOT_AUTHENTICATED',
    message: 'Authentication required',
    kind: 'UNAUTHORIZED',
  }),
  forbidden: (): AppError => ({
    code: 'FORBIDDEN',
    message: 'You do not have permission to access this resource',
    kind: 'FORBIDDEN',
  }),
} as const
