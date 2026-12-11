// Shared by the admin animal form (checks in the browser) and its save action
// (checks again on the server). The backend checks the file itself as well.
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_PHOTO_MB = 8;

// The blank "no photo" picture shown for a campaign without a photo.
export const NO_PHOTO = '/images/no-photo.svg';
