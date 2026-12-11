'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import type { Campaign } from '@/lib/backend';
import { NO_PHOTO } from '@/lib/photoRules';
import { deleteCampaign, saveCampaign } from '../actions';
import PhotoPicker from '../PhotoPicker';
import styles from '../admin.module.css';

export type OtherCampaign = Pick<Campaign, 'id' | 'title' | 'sort_order'>;

// "“Kennel Fund”", "“Kennel Fund” and “Cat Room Fund”", or "“A”, “B” and “C”".
function listTitles(campaigns: OtherCampaign[]) {
  const titles = campaigns.map((c) => `“${c.title}”`);
  return titles.length < 2 ? titles.join('') : `${titles.slice(0, -1).join(', ')} and ${titles.at(-1)}`;
}

export default function CampaignForm({
  campaign,
  otherCampaigns,
  photoFailed = false,
}: {
  campaign?: Campaign;
  otherCampaigns: OtherCampaign[]; // every campaign except this one, to spot a repeated order number
  photoFailed?: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveCampaign.bind(null, campaign?.id ?? null), null);

  // Warn (but still allow saving) when another campaign already has this order number.
  const [sortOrder, setSortOrder] = useState(campaign ? String(campaign.sort_order) : '');
  const sameOrder =
    sortOrder.trim() === '' ? [] : otherCampaigns.filter((other) => other.sort_order === Number(sortOrder));

  return (
    <>
      <form action={formAction} className={styles.formLayout}>
        <div className="formCard">
          {state?.error && (
            <p className={styles.error} role="alert">
              {state.error}
            </p>
          )}

          <label className="field">
            Title *
            <input
              className="input"
              name="title"
              maxLength={120}
              defaultValue={campaign?.title}
              placeholder="Kennel Fund"
              required
            />
          </label>

          <label className="field">
            Description <span className={styles.hint}>Shown on the website</span>
            <textarea
              className="input"
              name="description"
              maxLength={1000}
              defaultValue={campaign?.description ?? ''}
              placeholder="Help us build safe, comfortable kennels for 20 dogs."
            />
          </label>

          <label className="check">
            <input type="checkbox" name="isVisible" defaultChecked={campaign ? campaign.is_visible === 1 : true} />
            Show on the website
          </label>

          <label className="check">
            <input type="checkbox" name="isFeatured" defaultChecked={campaign?.is_featured === 1} />
            <span>
              Featured campaign{' '}
              <span className={styles.hint}>
                — shown large at the top of the Campaigns page, and its title is the Donate page headline. Only one
                campaign can be featured.
              </span>
            </span>
          </label>

          <label className="field">
            Order <span className={styles.hint}>Optional — lower numbers show first</span>
            <input
              className={`input ${styles.feeInput}`}
              type="number"
              name="sortOrder"
              min="0"
              max="999"
              step="1"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              placeholder={campaign ? '' : 'Last'}
            />
            {sameOrder.length > 0 && (
              <span className={styles.warning} role="status">
                ⚠ {listTitles(sameOrder)} already {sameOrder.length === 1 ? 'uses' : 'use'} order {sortOrder}. Pick a
                different number so the campaigns show in the order you want.
              </span>
            )}
          </label>

          <div className={styles.formButtons}>
            <Link href="/admin/campaigns" className="btn btnOutline">
              Cancel
            </Link>
            <button type="submit" className="btn btnBrown" disabled={pending}>
              {pending ? 'Saving…' : campaign ? 'Save Changes' : 'Add Campaign'}
            </button>
          </div>
        </div>

        <PhotoPicker
          savedPhoto={campaign?.photo_url ?? null}
          fallback={NO_PHOTO}
          emptyLabel="No photo — the website shows this blank picture instead. A photo is optional."
          failedMessage={photoFailed ? 'The campaign was saved, but the photo didn’t upload. Please try again.' : ''}
        />
      </form>

      {campaign && (
        <form
          action={deleteCampaign.bind(null, campaign.id)}
          className={`${styles.panel} ${styles.dangerZone}`}
          onSubmit={(event) => {
            if (!window.confirm(`Delete "${campaign.title}" permanently? This can't be undone.`)) event.preventDefault();
          }}
        >
          <p>
            <strong>Delete this campaign</strong> — removes it permanently. To just take it off the website, untick
            &quot;Show on the website&quot; instead.
          </p>
          <button type="submit" className={`btn ${styles.danger}`}>
            Delete
          </button>
        </form>
      )}
    </>
  );
}
