import { adminFetch } from '@/lib/session';
import type { FeeSchedule } from '@/lib/fees';
import FeesForm from './FeesForm';
import styles from '../admin.module.css';

export const metadata = { title: 'Adoption Fees' };

export default async function AdminFeesPage() {
  const res = await adminFetch('/api/public/fees');
  const schedule: FeeSchedule | null = res.ok ? (await res.json()).feeSchedule : null;

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Adoption Fees</h1>
      </div>
      <p className={styles.intro}>
        Every pet&apos;s price comes from this schedule, based on its species and age. To give one pet a different
        price (a bonded pair, a long-stay pet, a fee-waived event), set a <strong>price</strong> on that
        animal&apos;s page instead.
      </p>
      {schedule ? <FeesForm schedule={schedule} /> : <p className={styles.error}>Couldn&apos;t load the fees right now.</p>}
    </>
  );
}
