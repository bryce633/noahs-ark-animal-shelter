import Link from 'next/link';
import { adminFetch } from '@/lib/session';
import type { Campaign } from '@/lib/backend';
import { NO_PHOTO } from '@/lib/photoRules';
import { setCampaignVisible } from '../actions';
import styles from '../admin.module.css';
import DeleteCampaignButton from './DeleteCampaignButton';

export const metadata = { title: 'Campaigns' };

export default async function AdminCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string }>;
}) {
  const { saved, deleted } = await searchParams;
  const res = await adminFetch('/api/campaigns');
  const campaigns: Campaign[] = res.ok ? (await res.json()).campaigns : [];

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Campaigns</h1>
        <Link href="/admin/campaigns/new" className="btn btnBrown">
          + Add Campaign
        </Link>
      </div>

      <p className={styles.intro}>
        These are the fundraising campaigns on the website&apos;s Campaigns page. The <strong>featured</strong> one is
        shown large at the top, and its title is the Donate page headline.
      </p>

      {saved && <p className={styles.flash}>Saved! Your changes are on the website now.</p>}
      {deleted && <p className={styles.flash}>Campaign deleted.</p>}
      {!res.ok && <p className={styles.error}>Couldn&apos;t load campaigns right now.</p>}

      {res.ok && campaigns.length === 0 ? (
        <div className={`${styles.panel} ${styles.empty}`}>
          <p>No campaigns yet.</p>
          <p>Add one to show it on the website&apos;s Campaigns page.</p>
        </div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th aria-label="Photo" />
              <th>Title</th>
              <th className={styles.hideSmall}>Order</th>
              <th>Website</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {campaigns.map((campaign) => (
              <tr key={campaign.id}>
                <td>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className={styles.thumb} src={campaign.photo_url || NO_PHOTO} alt="" />
                </td>
                <td className={styles.nameCell}>
                  {campaign.title}
                  {campaign.is_featured === 1 && <span className={styles.specialTag}>Featured</span>}
                </td>
                <td className={styles.hideSmall}>{campaign.sort_order}</td>
                <td>
                  <span
                    className={
                      campaign.is_visible === 1 ? `${styles.status} ${styles.statusAvailable}` : styles.status
                    }
                  >
                    {campaign.is_visible === 1 ? 'Shown' : 'Hidden'}
                  </span>
                </td>
                <td>
                  <div className={styles.rowActions}>
                    <form action={setCampaignVisible.bind(null, campaign.id, campaign.is_visible !== 1)}>
                      <button type="submit" className={`btn btnOutline ${styles.smallBtn}`}>
                        {campaign.is_visible === 1 ? 'Hide' : 'Show on website'}
                      </button>
                    </form>
                    <Link href={`/admin/campaigns/${campaign.id}`} className={`btn btnNavy ${styles.smallBtn}`}>
                      Edit
                    </Link>
                    <DeleteCampaignButton id={campaign.id} title={campaign.title} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
