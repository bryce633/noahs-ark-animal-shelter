'use client';

import { createContext, useContext, useState, useTransition } from 'react';
import { sendForm, type FormKind } from '@/app/(site)/actions';
import { SHELTER } from '@/data/site';
import { MAX_PHOTO_MB } from '@/lib/photoRules';

type SubmitFormProps = {
  kind: FormKind; // which form this is, so the email is laid out for it
  successTitle: string;
  successMessage: string;
  children: React.ReactNode;
};

// True while the form is being sent, for SubmitButton.
const SendingContext = createContext(false);

// Wraps one of the website's forms: emails it to the shelter on submit (see
// app/(site)/actions.ts), then shows a thank-you message. If sending fails the
// form stays filled in and shows why, so nothing typed is lost.
export default function SubmitForm({ kind, successTitle, successMessage, children }: SubmitFormProps) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [sending, startSending] = useTransition();

  if (sent) {
    return (
      <div className="formCard" role="status">
        <p className="formHeading">{successTitle}</p>
        <p>{successMessage}</p>
      </div>
    );
  }

  return (
    <form
      className="formCard"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);

        const tooBig = [...formData.values()].some(
          (value) => value instanceof File && value.size > MAX_PHOTO_MB * 1024 * 1024
        );
        if (tooBig) {
          setError(`The photo is too large. Please use one under ${MAX_PHOTO_MB} MB.`);
          return;
        }

        setError('');
        startSending(async () => {
          try {
            const result = await sendForm(kind, formData);
            if ('error' in result) {
              setError(result.error);
              return;
            }
            setSent(true);
            window.scrollBy({ top: -200, behavior: 'smooth' });
          } catch {
            setError(`Sorry, we couldn’t send this right now. Please try again, or call us at ${SHELTER.phoneDisplay}.`);
          }
        });
      }}
    >
      <SendingContext value={sending}>{children}</SendingContext>

      {/* Hidden from people; spam bots fill it in (see actions.ts). */}
      <div className="honeypot" aria-hidden="true">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {error && (
        <p className="formError" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

// The form's submit button; shows "Sending…" while the form is being sent.
export function SubmitButton({ className, children }: { className: string; children: React.ReactNode }) {
  const sending = useContext(SendingContext);
  return (
    <button type="submit" className={className} disabled={sending}>
      {sending ? 'Sending…' : children}
    </button>
  );
}

export function CheckGroup({ name, options, columns = 3 }: { name: string; options: string[]; columns?: 3 | 4 }) {
  return (
    <div className={`checkGrid ${columns === 4 ? 'checkGrid4' : ''}`}>
      {options.map((option) => (
        <label key={option} className="check">
          <input type="checkbox" name={name} value={option} />
          {option}
        </label>
      ))}
    </div>
  );
}
