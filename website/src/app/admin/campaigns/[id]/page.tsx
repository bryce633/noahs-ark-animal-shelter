import Link from 'next/link';
import { notFound } from 'next/navigation';
import { adminFetch } from '@/lib/session';
import type { Campaign } from '@/lib/backend';
import CampaignForm from '../CampaignForm';
import styles from '../../admin.module.css';

export const metadata = { title: 'Edit Campaign' };

export default async function EditCampaignPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ photo?: string }>;
}) {
  const { id } = await params;
  const { photo } = await searchParams;
  if (!/^\d+$/.test(id)) notFound();

  const [res, allRes] = await Promise.all([adminFetch(`/api/campaigns/${id}`), adminFetch('/api/campaigns')]);
  if (res.status === 404) notFound();
  const campaign: Campaign = (await res.json()).campaign;
  const all: Campaign[] = allRes.ok ? (await allRes.json()).campaigns : [];
  const otherCampaigns = all.filter((other) => other.id !== campaign.id);

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Edit {campaign.title}</h1>
        <Link href="/admin/campaigns">← Back to campaigns</Link>
      </div>
      <CampaignForm
        campaign={campaign}
        otherCampaigns={otherCampaigns}
        photoFailed={photo === 'failed'}
        key={campaign.updated_at}
      />
    </>
  );
}
