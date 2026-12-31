'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { adminFetch } from '@/lib/session';
import { MAX_PHOTO_MB, PHOTO_TYPES } from '@/lib/photoRules';
import { SITE_PHOTO_SLOTS, type SitePhotoSlot } from '@/lib/sitePhotos';

export type AnimalFormState = { error: string } | null;

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

function refreshPages() {
  revalidatePath('/admin', 'layout');
  revalidatePath('/');
  revalidatePath('/adopt');
}

// The photo chosen in a form's PhotoPicker: null when none was chosen, or an
// error message when it can't be used. Checked before anything is saved, so a
// bad file doesn't leave a half-saved record.
function chosenPhoto(formData: FormData): { file: File | null } | { error: string } {
  const photo = formData.get('photo');
  const file = photo instanceof File && photo.size > 0 ? photo : null;
  if (file && !PHOTO_TYPES.includes(file.type)) {
    return { error: 'The photo must be a JPEG, PNG or WebP image.' };
  }
  if (file && file.size > MAX_PHOTO_MB * 1024 * 1024) {
    return { error: `The photo is too large. Please use one under ${MAX_PHOTO_MB} MB.` };
  }
  return { file };
}

// Uploads the chosen photo to `${recordPath}/photo`, or removes the saved one
// when the admin clicked "Remove photo". Returns false if the upload failed.
async function savePhoto(recordPath: string, file: File | null, formData: FormData) {
  if (file) {
    const upload = await adminFetch(`${recordPath}/photo`, {
      method: 'POST',
      headers: { 'Content-Type': file.type },
      body: await file.arrayBuffer(),
    });
    return upload.ok;
  }
  if (formData.get('removePhoto') === 'on') {
    await adminFetch(`${recordPath}/photo`, { method: 'DELETE' });
  }
  return true;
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

  const photo = chosenPhoto(formData);
  if ('error' in photo) return photo;

  const res = await adminFetch(animalId ? `/api/animals/${animalId}` : '/api/animals', {
    method: animalId ? 'PATCH' : 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    return { error: data?.error ?? 'Could not save this animal. Please try again.' };
  }

  const id = animalId ?? (await res.json()).animal.id;

  if (!(await savePhoto(`/api/animals/${id}`, photo.file, formData))) {
    // The animal itself was saved; send the admin to it to try the photo again.
    refreshPages();
    redirect(`/admin/animals/${id}?photo=failed`);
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

// ---- Campaigns ----

export type CampaignFormState = { error: string } | null;

function refreshCampaignPages() {
  revalidatePath('/admin', 'layout');
  revalidatePath('/campaigns');
  revalidatePath('/donate');
}

// Creates a new campaign (campaignId = null) or updates an existing one, then
// uploads or removes its photo.
export async function saveCampaign(
  campaignId: number | null,
  _prev: CampaignFormState,
  formData: FormData
): Promise<CampaignFormState> {
  const body = {
    title: text(formData, 'title'),
    description: text(formData, 'description'),
    isVisible: formData.get('isVisible') === 'on',
    isFeatured: formData.get('isFeatured') === 'on',
    sortOrder: text(formData, 'sortOrder'),
  };

  if (!body.title) return { error: 'Please enter the campaign’s title.' };

  const photo = chosenPhoto(formData);
  if ('error' in photo) return photo;

  const res = await adminFetch(campaignId ? `/api/campaigns/${campaignId}` : '/api/campaigns', {
    method: campaignId ? 'PATCH' : 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    return { error: data?.error ?? 'Could not save this campaign. Please try again.' };
  }

  const id = campaignId ?? (await res.json()).campaign.id;

  if (!(await savePhoto(`/api/campaigns/${id}`, photo.file, formData))) {
    // The campaign itself was saved; send the admin to it to try the photo again.
    refreshCampaignPages();
    redirect(`/admin/campaigns/${id}?photo=failed`);
  }

  refreshCampaignPages();
  redirect('/admin/campaigns?saved=1');
}

export async function deleteCampaign(campaignId: number) {
  const res = await adminFetch(`/api/campaigns/${campaignId}`, { method: 'DELETE' });
  if (!res.ok && res.status !== 404) {
    throw new Error('Could not delete this campaign.');
  }
  refreshCampaignPages();
  redirect('/admin/campaigns?deleted=1');
}

// Quick show / hide from the campaigns list.
export async function setCampaignVisible(campaignId: number, isVisible: boolean) {
  await adminFetch(`/api/campaigns/${campaignId}`, {
    method: 'PATCH',
    body: JSON.stringify({ isVisible }),
  });
  refreshCampaignPages();
}

export type SitePhotoState = { saved: true } | { error: string } | null;

// Replaces one of the home page photos (the banner, or the Our Mission / Our
// Vision photo) with the one chosen in its PhotoPicker, or puts back the
// website's original when the admin clicked "Use original photo".
export async function saveSitePhoto(slot: string, formData: FormData): Promise<SitePhotoState> {
  if (!SITE_PHOTO_SLOTS.includes(slot as SitePhotoSlot)) return { error: 'Unknown photo.' };

  const photo = chosenPhoto(formData);
  if ('error' in photo) return photo;
  if (!photo.file && formData.get('removePhoto') !== 'on') {
    return { error: 'Pick a new photo first (or click “Use original photo”), then click Save.' };
  }

  const uploaded = await savePhoto(`/api/site-photos/${slot}`, photo.file, formData);
  revalidatePath('/');
  revalidatePath('/admin', 'layout');
  return uploaded ? { saved: true } : { error: 'The photo didn’t upload. Please try again.' };
}
