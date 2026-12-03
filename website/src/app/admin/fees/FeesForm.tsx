'use client';

import { useActionState } from 'react';
import type { FeeSchedule, SpeciesFees } from '@/lib/fees';
import { saveFees } from '../actions';
import styles from '../admin.module.css';

function SpeciesFields({ name, title, youngName, fees }: {
  name: 'dog' | 'cat';
  title: string;
  youngName: string;
  fees: SpeciesFees;
}) {
  return (
    <fieldset className={styles.feeFieldset}>
      <legend className={styles.feeLegend}>{title}</legend>
      <div className={styles.feeFields}>
        <label className="field">
          {youngName} ($)
          <input className="input" type="number" name={`${name}Young`} min="0" step="0.01" defaultValue={fees.young} required />
        </label>
        <label className="field">
          Adult ($)
          <input className="input" type="number" name={`${name}Adult`} min="0" step="0.01" defaultValue={fees.adult} required />
        </label>
        <label className="field">
          Senior ($)
          <input className="input" type="number" name={`${name}Senior`} min="0" step="0.01" defaultValue={fees.senior} required />
        </label>
      </div>
      <div className="fieldRow">
        <label className="field">
          {youngName} if younger than (months)
          <input
            className="input"
            type="number"
            name={`${name}YoungUnderMonths`}
            min="1"
            max="60"
            step="1"
            defaultValue={fees.youngUnderMonths}
            required
          />
        </label>
        <label className="field">
          Senior from age (years)
          <input
            className="input"
            type="number"
            name={`${name}SeniorFromYears`}
            min="1"
            max="30"
            step="1"
            defaultValue={fees.seniorFromYears}
            required
          />
        </label>
      </div>
    </fieldset>
  );
}

export default function FeesForm({ schedule }: { schedule: FeeSchedule }) {
  const [state, formAction, pending] = useActionState(saveFees, null);

  return (
    <form action={formAction} className="formCard">
      {state && 'error' in state && (
        <p className={styles.error} role="alert">
          {state.error}
        </p>
      )}
      {state && 'saved' in state && (
        <p className={styles.flash} role="status">
          Saved! The new fees are on the website now.
        </p>
      )}

      <SpeciesFields name="dog" title="Dogs" youngName="Puppy" fees={schedule.dog} />
      <SpeciesFields name="cat" title="Cats" youngName="Kitten" fees={schedule.cat} />

      <label className="field">
        Other animals ($) <span className={styles.hint}>Rabbits, birds and anything that isn&apos;t a dog or cat</span>
        <input
          className={`input ${styles.feeInput}`}
          type="number"
          name="other"
          min="0"
          step="0.01"
          defaultValue={schedule.other}
          required
        />
      </label>

      <div className={styles.formButtons}>
        <button type="submit" className="btn btnBrown" disabled={pending}>
          {pending ? 'Saving…' : 'Save Fees'}
        </button>
      </div>
    </form>
  );
}
