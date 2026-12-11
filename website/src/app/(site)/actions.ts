'use server';

import { SHELTER } from '@/data/site';
import { sendShelterEmail } from '@/lib/email';
import { MAX_PHOTO_MB } from '@/lib/photoRules';

// The website's four public forms. Each one is emailed to the shelter (see
// lib/email.ts) as a plain list of "Label: answer" lines, with Reply-To set to
// the person who sent it so the shelter can just hit Reply.

export type FormKind = 'volunteer' | 'contact' | 'story' | 'adoption';
export type FormResult = { sent: true } | { error: string };

type Field = {
  name: string;
  label: string;
  required?: boolean;
  // text (default): one answer. list: checkbox group, answers joined.
  // yesNo: a single checkbox. month: <input type="month">. money: a price.
  kind?: 'text' | 'list' | 'yesNo' | 'month' | 'money';
};

type FormSpec = {
  title: string; // "volunteer application" — the email's first line is "New <title> from…"
  fields: Field[];
  senderName: (answers: Record<string, string>) => string;
  subject: (answers: Record<string, string>, senderName: string) => string;
  photoField?: string; // a file input whose image is attached to the email
};

const FORMS: Record<FormKind, FormSpec> = {
  volunteer: {
    title: 'volunteer application',
    fields: [
      { name: 'firstName', label: 'First name', required: true },
      { name: 'lastName', label: 'Last name', required: true },
      { name: 'email', label: 'Email', required: true },
      { name: 'phone', label: 'Phone', required: true },
      { name: 'street', label: 'Street address' },
      { name: 'city', label: 'City / State / ZIP' },
      { name: 'adult', label: '18 or older', kind: 'yesNo' },
      { name: 'days', label: 'Days available', kind: 'list' },
      { name: 'times', label: 'Times available', kind: 'list' },
      { name: 'interests', label: 'Interests', kind: 'list' },
      { name: 'experience', label: 'Experience' },
    ],
    senderName: (a) => `${a.firstName} ${a.lastName}`,
    subject: (_a, name) => `Volunteer application: ${name}`,
  },
  contact: {
    title: 'Contact form message',
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'email', label: 'Email', required: true },
      { name: 'phone', label: 'Phone' },
      { name: 'topic', label: 'Topic' },
      { name: 'message', label: 'Message', required: true },
    ],
    senderName: (a) => a.name,
    subject: (a, name) => `Website message${a.topic ? ` (${a.topic})` : ''}: ${name}`,
  },
  story: {
    title: 'Share Your Story submission',
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'email', label: 'Email', required: true },
      { name: 'petName', label: 'Pet’s name', required: true },
      { name: 'adoptionDate', label: 'Adopted', kind: 'month' },
      { name: 'story', label: 'Story', required: true },
    ],
    senderName: (a) => a.name,
    subject: (a, name) => `Adoption story: ${a.petName}, from ${name}`,
    photoField: 'photo',
  },
  adoption: {
    title: 'signed adoption agreement',
    fields: [
      { name: 'fullName', label: 'Full name', required: true },
      { name: 'address', label: 'Address', required: true },
      { name: 'cityStateZip', label: 'City / State / ZIP', required: true },
      { name: 'phone', label: 'Phone', required: true },
      { name: 'email', label: 'Email', required: true },
      { name: 'idNumber', label: 'Driver’s license / ID #', required: true },
      { name: 'animalName', label: 'Animal', required: true },
      { name: 'species', label: 'Species', required: true },
      { name: 'sex', label: 'Sex', required: true },
      { name: 'breed', label: 'Breed' },
      { name: 'color', label: 'Color / markings' },
      { name: 'age', label: 'Age' },
      { name: 'adoptionFee', label: 'Adoption fee shown', kind: 'money' },
      { name: 'spayNeuter', label: 'Spay / neuter', required: true },
      { name: 'adopterSignature', label: 'Signature (typed)', required: true },
      { name: 'printedName', label: 'Printed name', required: true },
      { name: 'signedDate', label: 'Date signed', required: true },
    ],
    senderName: (a) => a.fullName,
    subject: (a, name) => `Adoption agreement: ${name} for ${a.animalName}`,
  },
};

const MAX_ANSWER_LENGTH = 10_000;
const EMAIL_PATTERN = /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[^\s@<>()",;]+$/;
const TRY_AGAIN = `Sorry, we couldn’t send this right now. Please try again, or call us at ${SHELTER.phoneDisplay}.`;

function oneLine(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

// "2026-10" → "October 2026"
function formatMonth(value: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

function answerFor(field: Field, formData: FormData): string {
  if (field.kind === 'list') {
    return formData
      .getAll(field.name)
      .map((value) => oneLine(String(value)))
      .filter(Boolean)
      .join(', ');
  }
  if (field.kind === 'yesNo') return formData.get(field.name) === 'on' ? 'Yes' : 'No';

  const value = String(formData.get(field.name) ?? '').trim();
  if (field.kind === 'month') return formatMonth(value);
  if (field.kind === 'money' && value) return `$${value}`;
  return value;
}

// "Label: answer", with longer or multi-line answers on their own lines.
function formatAnswer(label: string, answer: string) {
  if (!answer) return `${label}: —`;
  if (answer.includes('\n') || answer.length > 80) {
    return `${label}:\n${answer
      .split('\n')
      .map((line) => `  ${line}`)
      .join('\n')}`;
  }
  return `${label}: ${answer}`;
}

// Sends one of the website's forms to the shelter by email. Called from
// components/SubmitForm.tsx with the form's fields.
export async function sendForm(kind: FormKind, formData: FormData): Promise<FormResult> {
  const spec = FORMS[kind];
  if (!spec) return { error: TRY_AGAIN };

  // A hidden "website" box that people never see; spam bots fill it in.
  // Pretend it worked so they don't try again.
  if (String(formData.get('website') ?? '').trim()) return { sent: true };

  const answers: Record<string, string> = {};
  for (const field of spec.fields) {
    const answer = answerFor(field, formData);
    if (field.required && !answer) return { error: `Please fill in “${field.label}”.` };
    if (answer.length > MAX_ANSWER_LENGTH) return { error: `“${field.label}” is too long. Please shorten it.` };
    answers[field.name] = answer;
  }

  const replyAddress = answers.email;
  if (!EMAIL_PATTERN.test(replyAddress)) return { error: 'Please enter a valid email address.' };
  const senderName = oneLine(spec.senderName(answers));

  // Agreement checkboxes ("agreeSection3", "agreeSection4", …) become one line.
  const agreed = [...formData.keys()]
    .map((key) => /^agreeSection(\d+)$/.exec(key)?.[1])
    .filter((number): number is string => Boolean(number))
    .sort((a, b) => Number(a) - Number(b));

  const attachments: NonNullable<Parameters<typeof sendShelterEmail>[0]['attachments']> = [];
  if (spec.photoField) {
    const photo = formData.get(spec.photoField);
    if (photo instanceof File && photo.size > 0) {
      if (!photo.type.startsWith('image/')) return { error: 'The photo must be an image file.' };
      if (photo.size > MAX_PHOTO_MB * 1024 * 1024) {
        return { error: `The photo is too large. Please use one under ${MAX_PHOTO_MB} MB.` };
      }
      attachments.push({
        filename: photo.name.replace(/[^\w.-]+/g, '-') || 'photo',
        content: Buffer.from(await photo.arrayBuffer()),
        contentType: photo.type,
      });
    }
  }

  const sentAt = new Date().toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const text = [
    `New ${spec.title} from the Noah’s Ark website.`,
    '',
    ...spec.fields.map((field) => formatAnswer(field.label, answers[field.name])),
    ...(agreed.length ? [formatAnswer('Agreed to sections', agreed.join(', '))] : []),
    ...(attachments.length ? ['', 'Their photo is attached.'] : []),
    '',
    '—',
    `Reply to this email to answer ${senderName} directly (${replyAddress}).`,
    `Sent from the website on ${sentAt} (Central Time).`,
  ].join('\n');

  try {
    await sendShelterEmail({
      subject: oneLine(spec.subject(answers, senderName)).slice(0, 200),
      text,
      replyTo: { name: senderName, address: replyAddress },
      attachments,
    });
    return { sent: true };
  } catch (error) {
    console.error(`[forms] Could not email a ${kind} form:`, error instanceof Error ? error.message : error);
    return { error: TRY_AGAIN };
  }
}
