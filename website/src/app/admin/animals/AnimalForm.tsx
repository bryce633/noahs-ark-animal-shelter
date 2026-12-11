'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { SEX_OPTIONS, SPECIES_OPTIONS, STATUS_OPTIONS, type Animal } from '@/lib/backend';
import { feeFor, formatFee, type FeeSchedule } from '@/lib/fees';
import { deleteAnimal, saveAnimal } from '../actions';
import PhotoPicker from '../PhotoPicker';
import styles from '../admin.module.css';

export default function AnimalForm({
  animal,
  schedule,
  photoFailed = false,
}: {
  animal?: Animal;
  schedule: FeeSchedule | null;
  photoFailed?: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveAnimal.bind(null, animal?.id ?? null), null);
  const [species, setSpecies] = useState(animal?.species ?? 'DOG');
  const [birthDate, setBirthDate] = useState(animal?.birth_date ?? '');
  // The price this animal gets from the fee schedule, shown beside the
  // price box so the admin knows what leaving it blank means.
  const scheduled = feeFor(schedule, species, birthDate || null, null);

  return (
    <>
      <form action={formAction} className={styles.formLayout}>
        <div className="formCard">
          {state?.error && (
            <p className={styles.error} role="alert">
              {state.error}
            </p>
          )}

          <div className="fieldRow">
            <label className="field">
              Name *
              <input className="input" name="name" defaultValue={animal?.name} required />
            </label>
            <label className="field">
              Status
              <select className="input" name="status" defaultValue={animal?.status ?? 'AVAILABLE'}>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
                {/* An animal saved with a status no longer offered keeps it, so saving doesn't change it by accident. */}
                {animal && !STATUS_OPTIONS.some((option) => option.value === animal.status) && (
                  <option value={animal.status}>{animal.status.charAt(0) + animal.status.slice(1).toLowerCase()}</option>
                )}
              </select>
            </label>
          </div>

          <label className="field">
            Price ($) <span className={styles.hint}>Optional</span>
            <input
              className={`input ${styles.feeInput}`}
              type="number"
              name="adoptionFee"
              min="0"
              step="0.01"
              inputMode="decimal"
              defaultValue={animal?.adoption_fee ?? ''}
              placeholder={scheduled ? String(scheduled.amount) : ''}
            />
            <span className={styles.hint}>
              {scheduled
                ? `Leave blank to use the fee schedule: ${formatFee(scheduled.amount)} (${scheduled.category}). Enter 0 to waive the fee.`
                : 'Leave blank to use the fee schedule. Enter 0 to waive the fee.'}
            </span>
          </label>

          <div className="fieldRow">
            <label className="field">
              Species *
              <select className="input" name="species" value={species} onChange={(e) => setSpecies(e.target.value)}>
                {SPECIES_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Sex
              <select className="input" name="sex" defaultValue={animal?.sex ?? 'UNKNOWN'}>
                {SEX_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="fieldRow">
            <label className="field">
              Breed
              <input className="input" name="breed" defaultValue={animal?.breed ?? ''} placeholder="Lab Mix" />
            </label>
            <label className="field">
              Color / markings
              <input
                className="input"
                name="color"
                defaultValue={animal?.color ?? ''}
                placeholder="Yellow, white chest"
              />
            </label>
          </div>

          <div className="fieldRow">
            <label className="field">
              Birth date
              <input
                className="input"
                type="date"
                name="birthDate"
                defaultValue={animal?.birth_date ?? ''}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            </label>
            <label className="field">
              Weight (lbs)
              <input
                className="input"
                type="number"
                name="weightLbs"
                min="0"
                step="0.1"
                defaultValue={animal?.weight_lbs ?? ''}
              />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" name="isAgeEstimated" defaultChecked={animal?.is_age_estimated === 1} />
            Birth date is a guess
          </label>

          <label className="field">
            Description <span className={styles.hint}>Shown on the website</span>
            <textarea
              className="input"
              name="description"
              defaultValue={animal?.description ?? ''}
              placeholder="Gentle, playful, and great with kids..."
            />
          </label>

          <div className="fieldRow">
            <label className="field">
              Arrival date
              <input className="input" type="date" name="intakeDate" defaultValue={animal?.intake_date ?? ''} />
            </label>
          </div>

          <div className={styles.formButtons}>
            <Link href="/admin/animals" className="btn btnOutline">
              Cancel
            </Link>
            <button type="submit" className="btn btnBrown" disabled={pending}>
              {pending ? 'Saving…' : animal ? 'Save Changes' : 'Add Animal'}
            </button>
          </div>
        </div>

        <PhotoPicker
          savedPhoto={animal?.photo_url ?? null}
          fallback={species === 'CAT' ? '/images/cat.png' : '/images/dog.png'}
          failedMessage={photoFailed ? 'The animal was saved, but the photo didn’t upload. Please try again.' : ''}
        />
      </form>

      {animal && (
        <form
          action={deleteAnimal.bind(null, animal.id)}
          className={`${styles.panel} ${styles.dangerZone}`}
          onSubmit={(event) => {
            if (!window.confirm(`Delete ${animal.name} permanently? This can't be undone.`)) event.preventDefault();
          }}
        >
          <p>
            <strong>Delete this animal</strong> — removes {animal.name} and all of their records permanently. To just
            hide them from the website, change the status instead.
          </p>
          <button type="submit" className={`btn ${styles.danger}`}>
            Delete
          </button>
        </form>
      )}
    </>
  );
}
