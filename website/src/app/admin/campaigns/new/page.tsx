import Link from 'next/link';
import { adminFetch } from '@/lib/session';
import type { Campaign } from '@/lib/backend';
import CampaignForm from '../CampaignForm';
import styles from '../../admin.module.css';

export const metadata = { title: 'Add Campaign' };

export default async function NewCampaignPage() {
  const res = await adminFetch('/api/campaigns');
  const campaigns: Campaign[] = res.ok ? (await res.json()).campaigns : [];

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Add Campaign</h1>
        <Link href="/admin/campaigns">← Back to campaigns</Link>
      </div>
      <CampaignForm otherCampaigns={campaigns} />
    </>
  );
}
