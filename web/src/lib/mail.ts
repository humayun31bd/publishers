import nodemailer from 'nodemailer';

export const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'support@arggbd.com';

export async function sendMail(to: string, subject: string, text: string, replyTo?: string) {
  if (!process.env.SMTP_HOST) {
    console.info('[mail:dev]', { to, subject, text });
    return;
  }
  const t = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await t.sendMail({ from: `ARGG Publications <${SUPPORT_EMAIL}>`, to, subject, text, replyTo });
}
