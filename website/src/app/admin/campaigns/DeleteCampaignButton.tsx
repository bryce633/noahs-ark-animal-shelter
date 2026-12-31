'use client';

import { deleteCampaign } from '../actions';
import styles from '../admin.module.css';

// The Delete button on each row of the campaigns list. Asks first, since
// deleting can't be undone.
export default function DeleteCampaignButton({ id, title }: { id: number; title: string }) {
  return (
    <form
      action={deleteCampaign.bind(null, id)}
      onSubmit={(event) => {
        if (!window.confirm(`Delete "${title}" permanently? This can't be undone.`)) event.preventDefault();
      }}
    >
      <button type="submit" className={`btn ${styles.danger} ${styles.smallBtn}`}>
        Delete
      </button>
    </form>
  );
}
