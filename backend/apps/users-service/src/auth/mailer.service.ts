import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { passwordResetLink } from '../domain/user';
import { AuthConfig } from '../security/auth.config';

export function buildPasswordResetMessage(
  origin: string,
  from: string,
  to: string,
  token: string,
) {
  const link = passwordResetLink(origin, token);
  return {
    from,
    to,
    subject: 'Reset your LiveBid password',
    text: [
      'A password reset was requested for your LiveBid account.',
      '',
      `Reset your password: ${link}`,
      '',
      'This link expires in 30 minutes and can be used once.',
      'If you did not request this, you can ignore this email.',
    ].join('\n'),
  };
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private transport: Transporter | null;

  constructor(private readonly config: AuthConfig) {
    if (!config.smtp) {
      this.transport = null;
      this.logger.warn(
        'SMTP is not configured. Password reset emails will not be delivered.',
      );
      return;
    }
    this.transport = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: config.smtp.user
        ? { user: config.smtp.user, pass: config.smtp.password }
        : undefined,
    });
  }

  isConfigured(): boolean {
    return this.transport !== null;
  }

  /** Replaces the transport in tests. Production code does not call this. */
  setTransport(transport: Transporter | null): void {
    this.transport = transport;
  }

  async sendPasswordReset(to: string, rawToken: string): Promise<void> {
    if (!this.transport || !this.config.smtp) {
      this.logger.warn(
        'Password reset email skipped because SMTP is not configured',
      );
      return;
    }
    const message = buildPasswordResetMessage(
      this.config.webAppOrigin,
      this.config.smtp.from,
      to,
      rawToken,
    );
    try {
      await this.transport.sendMail(message);
      this.logger.log('Password reset email handed to SMTP');
    } catch {
      this.logger.error('Password reset email delivery failed');
    }
  }
}
