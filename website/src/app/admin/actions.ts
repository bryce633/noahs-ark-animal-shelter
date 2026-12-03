'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { adminFetch } from '@/lib/session';
import { MAX_PHOTO_MB, PHOTO_TYPES } from '@/lib/photoRules';

export type AnimalFormState = { error: string } | null;

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

function refreshPages() {
  revalidatePath('/admin', 'layout');
  revalidatePath('/');
  revalidatePath('/adopt');
}

// Creates a new animal (animalId = null) or updates an existing one, then
// uploads or removes its photo.
export async function saveAnimal(
  animalId: number | null,
  _prev: AnimalFormState,
  formData: FormData
): Promise<AnimalFormState> {
  const body: Record<string, unknown> = {
    name: text(formData, 'name'),
    species: text(formData, 'species'),
    status: text(formData, 'status'),
    sex: text(formData, 'sex'),
    breed: text(formData, 'breed'),
    color: text(formData, 'color'),
    description: text(formData, 'description'),
    isAgeEstimated: formData.get('isAgeEstimated') === 'on',
  };

  // Dates and numbers are only sent when filled in.
  for (const key of ['birthDate', 'intakeDate', 'weightLbs']) {
    const value = text(formData, key);
    if (value) body[key] = value;
  }

  // A blank fee clears it, so the price tag disappears from the card.
  const fee = text(formData, 'adoptionFee');
  body.adoptionFee = fee === '' ? null : fee;

  if (!body.name) return { error: 'Please enter the animal’s name.' };

  // Check the photo before saving anything, so a bad file doesn't leave a
  // half-saved animal.
  const photo = formData.get('photo');
  const newPhoto = photo instanceof File && photo.size > 0 ? photo : null;
  if (newPhoto && !PHOTO_TYPES.includes(newPhoto.type)) {
    return { error: 'The photo must be a JPEG, PNG or WebP image.' };
  }
  if (newPhoto && newPhoto.size > MAX_PHOTO_MB * 1024 * 1024) {
    return { error: `The photo is too large. Please use one under ${MAX_PHOTO_MB} MB.` };
  }

  const res = await adminFetch(animalId ? `/api/animals/${animalId}` : '/api/animals', {
    method: animalId ? 'PATCH' : 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    return { error: data?.error ?? 'Could not save this animal. Please try again.' };
  }

  const id = animalId ?? (await res.json()).animal.id;

  if (newPhoto) {
    const upload = await adminFetch(`/api/animals/${id}/photo`, {
      method: 'POST',
      headers: { 'Content-Type': newPhoto.type },
      body: await newPhoto.arrayBuffer(),
    });
    if (!upload.ok) {
      // The animal itself was saved; send the admin to it to try the photo again.
      refreshPages();
      redirect(`/admin/animals/${id}?photo=failed`);
    }
  } else if (formData.get('removePhoto') === 'on') {
    await adminFetch(`/api/animals/${id}/photo`, { method: 'DELETE' });
  }

  refreshPages();
  redirect('/admin/animals?saved=1');
}

export async function deleteAnimal(animalId: number) {
  const res = await adminFetch(`/api/animals/${animalId}`, { method: 'DELETE' });
  if (!res.ok && res.status !== 404) {
    throw new Error('Could not delete this animal.');
  }
  refreshPages();
  redirect('/admin/animals?deleted=1');
}

export type FeesFormState = { error: string } | { saved: true } | null;

// Saves the shelter's adoption fee schedule (the admin Fees page).
export async function saveFees(_prev: FeesFormState, formData: FormData): Promise<FeesFormState> {
  const species = (name: 'dog' | 'cat') => ({
    young: text(formData, `${name}Young`),
    adult: text(formData, `${name}Adult`),
    senior: text(formData, `${name}Senior`),
    youngUnderMonths: text(formData, `${name}YoungUnderMonths`),
    seniorFromYears: text(formData, `${name}SeniorFromYears`),
  });

  const res = await adminFetch('/api/fees', {
    method: 'PUT',
    body: JSON.stringify({ dog: species('dog'), cat: species('cat'), other: text(formData, 'other') }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    return { error: data?.error ?? 'Could not save the fees. Please try again.' };
  }

  refreshPages();
  return { saved: true };
}

// Quick status change from the animals list (e.g. mark as Adopted).
export async function setAnimalStatus(animalId: number, status: string) {
  await adminFetch(`/api/animals/${animalId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  refreshPages();
}
