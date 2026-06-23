// Production EmailSender adapter (D-10): sends the reset link via Resend.
// Constructed only by the factory when NODE_ENV === 'production' AND
// RESEND_API_KEY is present, so the SDK is never initialized in dev/test.
import { Resend } from 'resend'
import type { IEmailSender } from '../application/ports/IEmailSender'

// Sender + reply addresses are wired from the platform base domain at deploy
// time. Kept as module constants here; promote to env if a custom from-address
// is needed (out of Phase-1 scope).
const FROM_ADDRESS = 'no-reply@plataforma.com.br'

export class ResendEmailSender implements IEmailSender {
  private readonly resend: Resend

  constructor(apiKey: string) {
    this.resend = new Resend(apiKey)
  }

  async sendPasswordReset(email: string, resetLink: string): Promise<void> {
    await this.resend.emails.send({
      from: FROM_ADDRESS,
      to: email,
      subject: 'Redefinição de senha',
      text:
        `Recebemos um pedido para redefinir sua senha.\n\n` +
        `Use o link abaixo (válido por 1 hora):\n${resetLink}\n\n` +
        `Se você não solicitou, ignore este e-mail.`,
    })
  }
}
