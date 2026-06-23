// Result<T> — hand-rolled discriminated union (D-15). No `neverthrow` dependency.
// The application layer returns Result<T> instead of throwing; the http layer
// (server/shared/errors.ts) maps Result.err -> HTTP status + standardized payload.

export interface AppError {
  code: string
  message: string
  kind: 'VALIDATION' | 'NOT_FOUND' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'CONFLICT' | 'INTERNAL'
}

export type Result<T, E = AppError> =
  | { success: true; data: T }
  | { success: false; error: E }

export const ok = <T>(data: T): Result<T, never> => ({ success: true, data })

export const err = <E>(error: E): Result<never, E> => ({ success: false, error })
