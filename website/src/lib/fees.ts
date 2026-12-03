// Adoption fees. The shelter sets a fee schedule in the admin side (prices
// for young, adult and senior dogs and cats, plus other animals); each pet's
// fee comes from it, unless the pet has its own price. This is the
// one place that works a pet's fee out, so the card, the Adopt page and the
// adoption agreement always agree.

export type SpeciesFees = {
  young: number;
  adult: number;
  senior: number;
  youngUnderMonths: number; // younger than this = puppy / kitten
  seniorFromYears: number; // this age or older = senior
};

export type FeeSchedule = { dog: SpeciesFees; cat: SpeciesFees; other: number };

export type PetFee = {
  amount: number;
  category: string; // e.g. "Senior dog" or "Price"
  special: boolean; // true when the pet's own price overrides the schedule
};

// "$150" for whole dollars, "$150.50" otherwise.
export function formatFee(amount: number) {
  return Number.isInteger(amount) ? `$${amount.toLocaleString('en-US')}` : `$${amount.toFixed(2)}`;
}

function ageInMonths(birthDate: string) {
  const born = new Date(birthDate);
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  return (now.getFullYear() - born.getFullYear()) * 12 + (now.getMonth() - born.getMonth());
}

// `species` is the backend's value (DOG, CAT, RABBIT…). With no birth date the
// pet is priced as an adult.
export function feeFor(
  schedule: FeeSchedule | null,
  species: string,
  birthDate: string | null,
  specialPrice: number | null
): PetFee | null {
  if (specialPrice !== null) return { amount: specialPrice, category: 'Price', special: true };
  if (!schedule) return null;

  const fees = species === 'DOG' ? schedule.dog : species === 'CAT' ? schedule.cat : null;
  if (!fees) return { amount: schedule.other, category: 'Other animal', special: false };

  const name = species === 'DOG' ? 'dog' : 'cat';
  const months = birthDate ? ageInMonths(birthDate) : null;
  if (months !== null && months < fees.youngUnderMonths) {
    return { amount: fees.young, category: name === 'dog' ? 'Puppy' : 'Kitten', special: false };
  }
  if (months !== null && months >= fees.seniorFromYears * 12) {
    return { amount: fees.senior, category: `Senior ${name}`, special: false };
  }
  return { amount: fees.adult, category: `Adult ${name}`, special: false };
}

// Plain-words age ranges for the Adopt page table, e.g. "under 1 year",
// "1–6 years", "7+ years".
export function describeAgeRanges(fees: SpeciesFees) {
  const youngYears = fees.youngUnderMonths % 12 === 0 ? fees.youngUnderMonths / 12 : null;
  const young =
    youngYears !== null ? `under ${youngYears} year${youngYears === 1 ? '' : 's'}` : `under ${fees.youngUnderMonths} months`;
  const adultStart = youngYears !== null ? `${youngYears}` : `${fees.youngUnderMonths} months`;
  const adultEnd = fees.seniorFromYears - 1;
  const adult = youngYears !== null ? `${adultStart}–${adultEnd} years` : `${adultStart} – ${adultEnd} years`;
  return { young, adult, senior: `${fees.seniorFromYears}+ years` };
}
