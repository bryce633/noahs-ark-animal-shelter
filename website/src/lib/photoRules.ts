// Shared by the admin photo pickers (checks in the browser) and the save
// actions (checks again on the server). The backend checks the file itself as well.
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_PHOTO_MB = 8;

// The blank "no photo" picture shown for a campaign without a photo.
export const NO_PHOTO = '/images/no-photo.svg';

// Uploaded photos are served straight from the backend, not resized by Next.js.
export function isUploadedPhoto(src: string) {
  return src.startsWith('http') || src.startsWith('/uploads/');
}
