import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import Hero from '@/components/Hero';
import { CampaignCard, EventRow } from '@/components/Cards';
import { EVENTS } from '@/data/campaigns';
import { GIVEBUTTER_URL, SHELTER } from '@/data/site';
import { campaignImage, getCampaigns } from '@/lib/campaigns';
import { isUploadedPhoto } from '@/lib/photoRules';
import styles from './campaigns.module.css';

export const metadata: Metadata = { title: 'Campaigns & Events' };

export default async function CampaignsPage() {
  // Campaigns are edited in the admin side; null means the backend is down.
  const campaigns = await getCampaigns();
  const featured = campaigns?.featured;
  const featuredImage = featured ? campaignImage(featured) : '';

  return (
    <>
      <Hero title="Campaigns & Events" subtitle="Join us, give, and help build a safe haven for animals in Colby." />

      {!campaigns && (
        <section className="section">
          <div className="container">
            <p className="lead">
              We couldn&apos;t load our campaigns right now. Please try again soon or call {SHELTER.phoneDisplay}.
            </p>
          </div>
        </section>
      )}

      {campaigns && !featured && campaigns.others.length === 0 && (
        <section className="section">
          <div className="container">
            <h2 className="sectionTitle">Fundraising Campaigns</h2>
            <p className="lead">
              Our fundraising campaigns will be posted here soon — check back! You can give anytime on our{' '}
              <Link href="/donate">Donate page</Link>.
            </p>
          </div>
        </section>
      )}

      {featured && (
        <section className="section">
          <div className="container">
            <h2 className="sectionTitle">Featured Campaign</h2>
            <article className={styles.featured}>
              <div className={styles.featuredPhoto}>
                <Image
                  src={featuredImage}
                  alt=""
                  fill
                  sizes="(max-width: 760px) 100vw, 400px"
                  unoptimized={isUploadedPhoto(featuredImage)}
                />
              </div>
              <div className={styles.featuredBody}>
                <h3 className={styles.featuredTitle}>{featured.title}</h3>
                {featured.description && <p>{featured.description}</p>}
                <Link href="/donate" className="btn btnBrown">
                  Donate with Givebutter
                </Link>
              </div>
            </article>
          </div>
        </section>
      )}

      {campaigns && campaigns.others.length > 0 && (
        <section className="section sectionGray">
          <div className="container">
            <h2 className="sectionTitle">More Ways to Make a Difference</h2>
            <div className="grid3">
              {campaigns.others.map((campaign) => (
                <CampaignCard
                  key={campaign.id}
                  title={campaign.title}
                  description={campaign.description ?? ''}
                  image={campaignImage(campaign)}
                  donateHref={GIVEBUTTER_URL}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <h2 className="sectionTitle">Upcoming Events</h2>
          <div className={styles.events}>
            {EVENTS.map((event) => (
              <EventRow key={event.title} {...event} />
            ))}
          </div>
        </div>
      </section>

      <section className={styles.host}>
        <div className="container">
          <h2 className={styles.hostTitle}>Want to host a fundraiser?</h2>
          <p>
            Birthday drives, school projects, business events — we&apos;ll help you plan it. Call{' '}
            <a href={SHELTER.phoneHref}>{SHELTER.phoneDisplay}</a> or email{' '}
            <a href={`mailto:${SHELTER.email}`}>{SHELTER.email}</a>.
          </p>
          <Link href="/volunteer" className="btn btnLight">
            Volunteer at an Event
          </Link>
        </div>
      </section>
    </>
  );
}
