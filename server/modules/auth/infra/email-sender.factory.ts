// EmailSender factory (D-10): selects the adapter from env at call time.
//   - production AND RESEND_API_KEY present -> ResendEmailSender (TLS delivery)
//   - everything else (dev/test, or no key) -> ConsoleEmailSender (logs the link)
// Keeps the wiring decision in one place so routes just call createEmailSender().
import { useEnv } from '../../../shared/env'
import type { IEmailSender } from '../application/ports/IEmailSender'
import { ConsoleEmailSender } from './ConsoleEmailSender'
import { ResendEmailSender } from './ResendEmailSender'

export function createEmailSender(): IEmailSender {
  const env = useEnv()
  if (env.NODE_ENV === 'production' && env.RESEND_API_KEY) {
    return new ResendEmailSender(env.RESEND_API_KEY)
  }
  // Dev/test, or production with no key configured: fall back to the console
  // adapter so the flow never silently fails on a missing dependency.
  return new ConsoleEmailSender()
}
