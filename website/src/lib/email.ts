import nodemailer from 'nodemailer';
import { SHELTER } from '@/data/site';

// Sends the website's form submissions to the shelter by email, through an
// SMTP account — by default the shelter's own Gmail, using an app password.
// Only server code uses this (the form actions in app/(site)/actions.ts).
//
// Set these in website/.env.local (git-ignored — never commit it):
//   SMTP_USER=Noahsarkcolby@gmail.com
//   SMTP_PASS=the 16-letter Gmail app password
// Optional:
//   SMTP_HOST       default smtp.gmail.com
//   SMTP_PORT       default 465
//   FORMS_EMAIL_TO  who receives the forms; default the shelter's email
//
// Without SMTP_USER / SMTP_PASS, `npm run dev` prints each email in the
// terminal instead of sending it, so the forms can be tried without an account.

export type ShelterEmail = {
  subject: string;
  text: string;
  replyTo: { name: string; address: string };
  attachments?: { filename: string; content: Buffer; contentType: string }[];
};

export async function sendShelterEmail(email: ShelterEmail): Promise<'sent' | 'printed'> {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Form email is not set up: SMTP_USER and SMTP_PASS are missing.');
    }
    const files = email.attachments?.map((file) => `${file.filename} (${Math.round(file.content.length / 1024)} KB)`);
    console.log(
      [
        '',
        '[forms] Email is not set up (SMTP_USER / SMTP_PASS in website/.env.local), so here is what would be sent:',
        `Subject: ${email.subject}`,
        `Reply-To: ${email.replyTo.name} <${email.replyTo.address}>`,
        ...(files?.length ? [`Attachments: ${files.join(', ')}`] : []),
        '',
        email.text,
      ].join('\n')
    );
    return 'printed';
  }

  const port = Number(process.env.SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transport.sendMail({
    from: { name: 'Noah’s Ark Website', address: user },
    to: process.env.FORMS_EMAIL_TO || SHELTER.email,
    replyTo: email.replyTo,
    subject: email.subject,
    text: email.text,
    attachments: email.attachments,
    signal: AbortSignal.timeout(20_000),
  });
  return 'sent';
}
