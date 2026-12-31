'use client';

import { useEffect, useRef, useState } from 'react';
import { MAX_PHOTO_MB, PHOTO_TYPES } from '@/lib/photoRules';
import styles from './admin.module.css';

// The photo box beside the admin animal, campaign and home page photo forms.
// Shows the saved photo, a newly chosen file (previewed before saving), or the
// fallback. Nothing is uploaded until the form is saved: the chosen file goes
// with the form as "photo", and removing a saved photo sends "removePhoto".
export default function PhotoPicker({
  savedPhoto,
  fallback,
  emptyLabel = 'No photo yet — a placeholder will be shown on the website.',
  removeLabel = 'Remove photo',
  wide = false,
  failedMessage = '',
}: {
  savedPhoto: string | null;
  fallback: string; // placeholder shown when there's no photo
  emptyLabel?: string; // the note under the placeholder
  removeLabel?: string; // the button that takes the photo away
  wide?: boolean; // a wide banner preview instead of a square
  failedMessage?: string; // shown when the last upload didn't work
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [chosenPreview, setChosenPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [photoError, setPhotoError] = useState(failedMessage);
  const current = removed ? '' : savedPhoto ?? '';
  const preview = chosenPreview ?? current;

  useEffect(() => {
    return () => {
      if (chosenPreview) URL.revokeObjectURL(chosenPreview);
    };
  }, [chosenPreview]);

  function choosePhoto(file: File | undefined) {
    setPhotoError('');
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setPhotoError('Please choose a JPEG, PNG or WebP photo.');
    } else if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      setPhotoError(`That photo is ${(file.size / 1024 / 1024).toFixed(1)} MB. Please use one under ${MAX_PHOTO_MB} MB.`);
    } else {
      setChosenPreview(URL.createObjectURL(file));
      setRemoved(false);
      return;
    }
    if (fileInput.current) fileInput.current.value = '';
  }

  function removePhoto() {
    if (fileInput.current) fileInput.current.value = '';
    setChosenPreview(null);
    setRemoved(true);
    setPhotoError('');
  }

  return (
    <aside className={wide ? `${styles.preview} ${styles.previewWide}` : styles.preview}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={wide ? `${styles.previewImage} ${styles.previewImageWide}` : styles.previewImage}
        src={preview || fallback}
        alt="Photo preview"
      />
      <p className={styles.previewLabel}>
        {chosenPreview ? 'New photo — it uploads when you save.' : preview ? 'Current photo' : emptyLabel}
      </p>

      <div className={styles.photoButtons}>
        <label className={`btn btnNavy ${styles.uploadButton}`}>
          {preview ? 'Change photo' : 'Upload photo'}
          <input
            ref={fileInput}
            className={styles.visuallyHidden}
            type="file"
            name="photo"
            accept={PHOTO_TYPES.join(',')}
            onChange={(e) => choosePhoto(e.target.files?.[0])}
          />
        </label>
        {preview && (
          <button type="button" className={`btn btnOutline ${styles.uploadButton}`} onClick={removePhoto}>
            {removeLabel}
          </button>
        )}
      </div>
      {removed && savedPhoto && <input type="hidden" name="removePhoto" value="on" />}
      <p className={styles.hint}>JPEG, PNG or WebP, up to {MAX_PHOTO_MB} MB.</p>
      {photoError && (
        <p className={styles.photoError} role="alert">
          {photoError}
        </p>
      )}
    </aside>
  );
}
