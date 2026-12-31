import { connection } from 'next/server';
import { BACKEND_URL } from './backend';

// Home page photos the shelter can replace on the admin side (Photos). Each
// one is the uploaded photo's /uploads/... path, or null for the original.

export type SitePhotoSlot = 'hero' | 'mission' | 'vision';
export type SitePhotos = Record<SitePhotoSlot, string | null>;

type SitePhotoInfo = {
  title: string; // shown on the admin Photos page
  where: string;
  tip: string;
  original: string; // the photo the website came with
  originalAlt: string;
  wide?: boolean; // shown as a wide banner rather than a square
};

export const SITE_PHOTOS: Record<SitePhotoSlot, SitePhotoInfo> = {
  hero: {
    title: 'Top banner',
    where: 'The big photo behind the shelter’s name at the top of the home page. It’s darkened a little so the words stay easy to read.',
    tip: 'Use a wide photo, at least 1600 pixels across. On phones only the middle of it shows, so keep the animals near the center.',
    original: '/images/hero.png',
    originalAlt: '',
    wide: true,
  },
  mission: {
    title: 'Our Mission photo',
    where: 'Beside the “Our Mission” text on the home page.',
    tip: 'It’s shown as a square, so keep the animal near the middle of the photo.',
    original: '/images/dog.png',
    originalAlt: 'A smiling yellow Lab',
  },
  vision: {
    title: 'Our Vision photo',
    where: 'Beside the “Our Vision” text on the home page.',
    tip: 'It’s shown as a square, so keep the animal near the middle of the photo.',
    original: '/images/cat.png',
    originalAlt: 'A calico cat',
  },
};

export const SITE_PHOTO_SLOTS = Object.keys(SITE_PHOTOS) as SitePhotoSlot[];

const ORIGINALS: SitePhotos = { hero: null, mission: null, vision: null };

// The shelter's uploaded home page photos. If the backend can't be reached,
// the website's original photos are used.
export async function getSitePhotos(): Promise<SitePhotos> {
  await connection();
  try {
    const res = await fetch(`${BACKEND_URL}/api/public/site-photos`, { cache: 'no-store' });
    if (res.ok) return { ...ORIGINALS, ...(await res.json()).sitePhotos };
  } catch {
    // fall through to the originals
  }
  return ORIGINALS;
}

// What to show for one photo. The shelter's own photos sit beside text that
// says what they're about, so they're marked decorative (empty alt text).
export function sitePhoto(photos: SitePhotos, slot: SitePhotoSlot) {
  const custom = photos[slot];
  return custom ? { src: custom, alt: '' } : { src: SITE_PHOTOS[slot].original, alt: SITE_PHOTOS[slot].originalAlt };
}
