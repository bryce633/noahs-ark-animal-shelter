import Image from 'next/image';
import Link from 'next/link';
import type { Pet } from '@/lib/pets';
import { formatFee } from '@/lib/fees';
import PetDescription from './PetDescription';
import styles from './Cards.module.css';

export function PetCard({ pet, large = false }: { pet: Pet; large?: boolean }) {
  return (
    <article className={`${styles.petCard} ${large ? styles.petLarge : ''}`}>
      <div className={styles.petPhoto}>
        <Image
          src={pet.image}
          alt={`${pet.name} the ${pet.species === 'other' ? 'pet' : pet.species}`}
          fill
          sizes="(max-width: 600px) 100vw, 300px"
          unoptimized={pet.image.startsWith('http') || pet.image.startsWith('/uploads/')}
        />
        {pet.fee && (
          <p className={`${styles.priceTag} ${pet.fee.special ? styles.priceSpecial : ''}`}>
            <span className={styles.priceAmount}>{pet.fee.amount === 0 ? 'Free' : formatFee(pet.fee.amount)}</span>
            <span className={styles.priceLabel}>
              {pet.fee.amount === 0 ? 'fee waived' : pet.fee.special ? 'price' : 'adoption fee'}
            </span>
          </p>
        )}
      </div>
      <h3 className={styles.petName} title={pet.name}>
        {pet.name}
      </h3>
      <p className={styles.petDetails}>{pet.details}</p>
      <PetDescription name={pet.name} text={pet.description}>
        <Link href={`/adopt?apply=${pet.id}#apply`} className={`btn btnWhite ${styles.cardButton}`}>
          Meet Me
        </Link>
      </PetDescription>
    </article>
  );
}

type InfoCardProps = { title: string; body: string; large?: boolean };

export function InfoCard({ title, body, large = false }: InfoCardProps) {
  return (
    <article className={`${styles.infoCard} ${large ? styles.infoLarge : ''}`}>
      <h3 className={styles.infoTitle}>{title}</h3>
      <p>{body}</p>
    </article>
  );
}

type CampaignCardProps = {
  title: string;
  description: string;
  image: string;
  donateHref: string;
};

export function CampaignCard({ title, description, image, donateHref }: CampaignCardProps) {
  return (
    <article className={styles.whitePhotoCard}>
      <div className={styles.wideImage}>
        <Image
          src={image}
          alt=""
          fill
          sizes="(max-width: 600px) 100vw, 320px"
          unoptimized={image.startsWith('http') || image.startsWith('/uploads/')}
        />
      </div>
      <div className={styles.cardBody}>
        <h3 className={styles.cardTitle}>{title}</h3>
        <p className={styles.campaignText}>{description}</p>
        <a href={donateHref} className={`btn btnBrown ${styles.cardButton}`}>
          Give Now
        </a>
      </div>
    </article>
  );
}

type StoryCardProps = {
  name: string;
  home: string;
  quote: string;
  image: string;
};

export function StoryCard({ name, home, quote, image }: StoryCardProps) {
  return (
    <article className={styles.whitePhotoCard}>
      <div className={styles.storyImage}>
        <Image src={image} alt={name} fill sizes="(max-width: 600px) 100vw, 320px" />
      </div>
      <div className={styles.cardBody}>
        <span className="badge badgeGreen">ADOPTED</span>
        <h3 className={styles.cardTitle}>{name}</h3>
        <p className={styles.storyHome}>{home}</p>
        <p className={styles.quote}>“{quote}”</p>
      </div>
    </article>
  );
}

type EventRowProps = {
  month: string;
  day: string;
  title: string;
  when: string;
  description: string;
};

export function EventRow({ month, day, title, when, description }: EventRowProps) {
  return (
    <article className={styles.eventRow}>
      <div className={styles.date}>
        <span className={styles.month}>{month}</span>
        <span className={styles.day}>{day}</span>
      </div>
      <div className={styles.eventInfo}>
        <h3 className={styles.eventTitle}>{title}</h3>
        <p className={styles.eventWhen}>{when}</p>
        <p>{description}</p>
      </div>
      <Link href="/location" className="btn btnOutline">
        Learn More
      </Link>
    </article>
  );
}
