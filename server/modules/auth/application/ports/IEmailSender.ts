// Port (application layer): transactional email delivery (D-10). Implemented by
// infra adapters — ConsoleEmailSender (dev) and ResendEmailSender (prod). The
// application layer depends only on this interface; no SDK/env leaks across it.
//
// Phase 1 only needs the password-reset message. Later phases extend this port
// with their own transactional messages (signup confirmation, payout notices…).
export interface IEmailSender {
  /** Deliver a password-reset link to `email`. In dev the link is logged to the
   *  server console (no external dependency); in prod it is sent via Resend. */
  sendPasswordReset(email: string, resetLink: string): Promise<void>
}
