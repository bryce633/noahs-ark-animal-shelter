import { adminFetch } from '@/lib/session';
import { SITE_PHOTOS, SITE_PHOTO_SLOTS, type SitePhotos } from '@/lib/sitePhotos';
import SitePhotoForm from './SitePhotoForm';
import styles from '../admin.module.css';

export const metadata = { title: 'Home Page Photos' };

export default async function AdminPhotosPage() {
  const res = await adminFetch('/api/public/site-photos');
  const photos: SitePhotos | null = res.ok ? (await res.json()).sitePhotos : null;

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Home Page Photos</h1>
      </div>
      <p className={styles.intro}>
        Change the photos on the website&apos;s home page. Choose a photo, then click <strong>Save</strong> — it shows
        on the website right away. <strong>Use original photo</strong> puts back the photo the website came with.
      </p>

      {photos ? (
        SITE_PHOTO_SLOTS.map((slot) => {
          const { title, where, tip, original, wide } = SITE_PHOTOS[slot];
          return (
            <SitePhotoForm
              key={slot}
              slot={slot}
              title={title}
              where={where}
              tip={tip}
              original={original}
              wide={wide}
              savedPhoto={photos[slot]}
            />
          );
        })
      ) : (
        <p className={styles.error}>Couldn&apos;t load the photos right now.</p>
      )}
    </>
  );
}
