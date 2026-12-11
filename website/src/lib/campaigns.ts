import { connection } from 'next/server';
import { BACKEND_URL, type PublicCampaign } from './backend';
import { NO_PHOTO } from './photoRules';

// Fundraising campaigns, edited in the admin side under Campaigns.

// The Donate page headline when there is no featured campaign.
export const DEFAULT_CAMPAIGN_TITLE = 'Help Noah’s Ark Open Its Doors!';

// A campaign's photo, or the blank "no photo" picture when it has none.
export function campaignImage(campaign: { photo_url: string | null }) {
  return campaign.photo_url || NO_PHOTO;
}

// Uploaded photos are served straight from the backend, not resized by Next.js.
export function isUploadedPhoto(src: string) {
  return src.startsWith('http') || src.startsWith('/uploads/');
}

// The campaigns shown on the website: the featured one (if any) and the rest,
// in the admin's order. Returns null when the backend can't be reached so
// pages can show a friendly message instead.
export async function getCampaigns(): Promise<{ featured: PublicCampaign | null; others: PublicCampaign[] } | null> {
  await connection();
  try {
    const res = await fetch(`${BACKEND_URL}/api/public/campaigns`, { cache: 'no-store' });
    if (!res.ok) return null;
    const { campaigns }: { campaigns: PublicCampaign[] } = await res.json();
    const featured = campaigns.find((campaign) => campaign.is_featured === 1) ?? null;
    return { featured, others: campaigns.filter((campaign) => campaign !== featured) };
  } catch {
    return null;
  }
}
