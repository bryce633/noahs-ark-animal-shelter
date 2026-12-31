'use client';

import { useState, useTransition } from 'react';
import PhotoPicker from '../PhotoPicker';
import { saveSitePhoto, type SitePhotoState } from '../actions';
import styles from '../admin.module.css';

type SitePhotoFormProps = {
  slot: string;
  title: string;
  where: string;
  tip: string;
  original: string; // the photo the website came with
  wide?: boolean;
  savedPhoto: string | null; // the shelter's uploaded photo, if any
};

// One home page photo on the admin Photos page: pick a new one (or go back to
// the original) and save. Sent with onSubmit rather than a form action so a
// failed upload doesn't clear the chosen file.
export default function SitePhotoForm({ slot, title, where, tip, original, wide = false, savedPhoto }: SitePhotoFormProps) {
  const [result, setResult] = useState<SitePhotoState>(null);
  const [saving, startSaving] = useTransition();

  return (
    <form
      className={`${styles.formLayout} ${styles.sitePhotoForm} ${wide ? styles.sitePhotoFormWide : ''}`}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setResult(null);
        startSaving(async () => {
          try {
            setResult(await saveSitePhoto(slot, formData));
          } catch {
            setResult({ error: 'Couldn’t save the photo right now. Please try again.' });
          }
        });
      }}
    >
      <div className={styles.panel}>
        <h2 className={styles.panelTitle}>{title}</h2>
        <p>{where}</p>
        <p className={styles.hint}>{tip}</p>
        <div className={styles.formButtons}>
          <button type="submit" className="btn btnBrown" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
        {result && 'saved' in result && (
          <p className={styles.flash} role="status">
            Saved! It’s on the home page now.
          </p>
        )}
        {result && 'error' in result && (
          <p className={styles.error} role="alert">
            {result.error}
          </p>
        )}
      </div>

      {/* A new key after saving starts the picker fresh with the saved photo. */}
      <PhotoPicker
        key={savedPhoto ?? 'original'}
        savedPhoto={savedPhoto}
        fallback={original}
        wide={wide}
        emptyLabel="The website’s original photo."
        removeLabel="Use original photo"
      />
    </form>
  );
}
