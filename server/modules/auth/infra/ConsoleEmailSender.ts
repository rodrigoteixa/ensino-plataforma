// Dev EmailSender adapter (D-10): prints the reset link to the server console
// instead of sending a real email. This keeps Phase 1 free of any blocking
// external email dependency — the developer reads the link from the dev log.
//
// SECURITY (threat T-04-04, accepted): the link is printed only to the LOCAL dev
// console; production uses ResendEmailSender over TLS. Never enable this adapter
// in production (the factory guards that via NODE_ENV).
import type { IEmailSender } from '../application/ports/IEmailSender'

export class ConsoleEmailSender implements IEmailSender {
  async sendPasswordReset(email: string, resetLink: string): Promise<void> {
    // eslint-disable-next-line no-console
    console.info(`[email] password reset for ${email}: ${resetLink}`)
  }
}
