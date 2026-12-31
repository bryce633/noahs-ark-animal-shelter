import { Router, HttpError } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';
import { db } from '../db.js';
import { removeUploadedPhoto, saveUploadedPhoto } from './photos.js';

// Home page photos the shelter can replace from the website's admin side: the
// big banner at the top ("hero") and the Our Mission and Our Vision photos.
// Each one is an uploaded photo's /uploads/... path, or null to keep the
// website's original photo. They're stored together as JSON in settings.
export const sitePhotosRouter = new Router();

export const SITE_PHOTO_SLOTS = ['hero', 'mission', 'vision'];
const SETTING_KEY = 'sitePhotos';

export function getSitePhotos() {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(SETTING_KEY);
  const saved = row ? JSON.parse(row.value) : {};
  return Object.fromEntries(SITE_PHOTO_SLOTS.map((slot) => [slot, saved[slot] ?? null]));
}

function setSitePhoto(slot, photoUrl) {
  const photos = { ...getSitePhotos(), [slot]: photoUrl };
  db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
  ).run(SETTING_KEY, JSON.stringify(photos));
  return photos;
}

function slotOr404(slot) {
  if (!SITE_PHOTO_SLOTS.includes(slot)) {
    throw new HttpError(404, `No home page photo called "${slot}" (use ${SITE_PHOTO_SLOTS.join(', ')})`);
  }
  return slot;
}

// GET /api/public/site-photos — no login, so the website can show them.
sitePhotosRouter.get('/api/public/site-photos', async (req, res, ctx) => {
  ctx.sendJson(200, { sitePhotos: getSitePhotos() });
});

// POST /api/site-photos/:slot/photo — body is the raw image (Content-Type image/...).
// Replaces that photo; the previously uploaded file (if any) is deleted.
sitePhotosRouter.post('/api/site-photos/:slot/photo', requireAuth, async (req, res, ctx) => {
  const slot = slotOr404(ctx.params.slot);
  const previous = getSitePhotos()[slot];
  const photoUrl = await saveUploadedPhoto(req, `site-${slot}`);
  const photos = setSitePhoto(slot, photoUrl);
  removeUploadedPhoto(previous);
  ctx.sendJson(200, { sitePhotos: photos });
});

// DELETE /api/site-photos/:slot/photo — goes back to the website's original photo.
sitePhotosRouter.delete('/api/site-photos/:slot/photo', requireAuth, async (req, res, ctx) => {
  const slot = slotOr404(ctx.params.slot);
  const previous = getSitePhotos()[slot];
  const photos = setSitePhoto(slot, null);
  removeUploadedPhoto(previous);
  ctx.sendJson(200, { sitePhotos: photos });
});
