import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const transporter = env.SMTP
  ? nodemailer.createTransport({
      host: env.SMTP.host,
      port: env.SMTP.port,
      requireTLS: env.NODE_ENV==='production',
      secure: env.SMTP.port === 465,
      auth: {
        user: env.SMTP.user,
        pass: env.SMTP.pass,
      },
    })
  : null;

const escapeHtml = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const deliverAuthLink = async (
  kind: 'email verification' | 'password reset',
  to: string,
  subject: string,
  url: string,
): Promise<void> => {
  if (!transporter || !env.SMTP) {
    console.warn('SMTP unavailable. Cannot deliver '+kind+'.');
    return;
  }

  await transporter.sendMail({
    from: env.SMTP.mailFrom,
    to,
    subject,
    text: `${subject}\n\n${url}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>${escapeHtml(subject)}</p><p><a href="${escapeHtml(url)}">Continue</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
};

/** Sends an email-verification link when SMTP is configured. */
export const sendVerificationEmail = async (to: string, token: string): Promise<void> => {
  const url = new URL('/verify-email', env.CLIENT_URL);
  url.searchParams.set('token', token);

  await deliverAuthLink('email verification', to, 'Verify your CreatorPilot email', url.toString());
};

/** Sends a password-reset link when SMTP is configured. */
export const sendPasswordResetEmail = async (to: string, token: string): Promise<void> => {
  const url = new URL('/reset-password', env.CLIENT_URL);
  url.searchParams.set('token', token);

  await deliverAuthLink('password reset', to, 'Reset your CreatorPilot password', url.toString());
};
