import type { Metadata } from 'next';

// A blank placeholder while the Donate page is being redone. Every Donate
// button on the site still links here. The full page it replaced (donation
// box, sponsor tiers, other ways to give) is in git history, and
// DonationBox.tsx and donate.module.css are kept for reuse.
export const metadata: Metadata = {
  title: 'Donate',
  robots: { index: false }, // keep search engines off the placeholder
};

export default function DonatePage() {
  return (
    <section className="section" style={{ minHeight: '50vh' }}>
      <div className="container">
        <h1 className="sectionTitle">Donate</h1>
        <p className="lead">This page is coming soon.</p>
      </div>
    </section>
  );
}
