import { describeAgeRanges, formatFee, type FeeSchedule as Schedule, type SpeciesFees } from '@/lib/fees';
import styles from './adopt.module.css';

function SpeciesCard({ title, youngName, fees }: { title: string; youngName: string; fees: SpeciesFees }) {
  const ages = describeAgeRanges(fees);
  const rows = [
    { name: youngName, age: ages.young, amount: fees.young },
    { name: 'Adult', age: ages.adult, amount: fees.adult },
    { name: 'Senior', age: ages.senior, amount: fees.senior },
  ];

  return (
    <div className={`whiteCard ${styles.feeCard}`}>
      <h3 className={styles.feeTitle}>{title}</h3>
      <ul className={styles.feeList}>
        {rows.map((row) => (
          <li key={row.name} className={styles.feeRow}>
            <span>
              <span className={styles.feeName}>{row.name}</span>
              <span className={styles.feeAge}>{row.age}</span>
            </span>
            <span className={styles.feeAmount}>{formatFee(row.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The shelter's fee schedule, shown on the Adopt page so people know the
// cost before choosing a pet. Prices come from the admin side's Fees page.
export default function FeeSchedule({ schedule }: { schedule: Schedule }) {
  return (
    <>
      <div className={styles.feeGrid}>
        <SpeciesCard title="Dogs" youngName="Puppy" fees={schedule.dog} />
        <SpeciesCard title="Cats" youngName="Kitten" fees={schedule.cat} />
      </div>
      <p className={styles.feeOther}>
        Other animals: <strong>{formatFee(schedule.other)}</strong>
      </p>
      <p className={styles.feeNote}>
        Every fee helps cover veterinary care, spay/neuter, vaccinations, food, shelter and rehabilitation. Some pets
        have their own price, shown in <span className={styles.feeNoteGreen}>green</span> on their card.
      </p>
    </>
  );
}
