import { mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Router, HttpError, readRawBody } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';
import { parseId } from '../lib/validate.js';
import { config } from '../config.js';
import { db } from '../db.js';

// Animal, campaign and home page photos uploaded from the website's admin side. Files are
// saved in config.uploadsDir (data/uploads by default) and served publicly at
// /uploads/<file>; the record's photo_url stores that /uploads/... path.
export const photosRouter = new Router();

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const UPLOAD_PREFIX = '/uploads/';
const FILE_NAME = /^[\w-]+\.(jpg|png|webp)$/;
const CONTENT_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

mkdirSync(config.uploadsDir, { recursive: true });

// Works out the image type from the file's first bytes rather than trusting
// the name or Content-Type, so only real JPEG/PNG/WebP files are kept.
function detectImageType(buffer) {
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// Deletes a previously uploaded photo file. Links to photos elsewhere on the
// web (photo_url starting with http) are left alone.
export function removeUploadedPhoto(photoUrl) {
  if (!photoUrl || !photoUrl.startsWith(UPLOAD_PREFIX)) return;
  const fileName = photoUrl.slice(UPLOAD_PREFIX.length);
  if (!FILE_NAME.test(fileName)) return;
  const filePath = path.join(config.uploadsDir, fileName);
  if (existsSync(filePath)) unlinkSync(filePath);
}

// Reads an uploaded photo from the request body (raw image bytes with an
// image/* Content-Type), saves it as <namePrefix>-<time>.<type>, and returns
// its /uploads/... path.
export async function saveUploadedPhoto(req, namePrefix) {
  if (!(req.headers['content-type'] || '').startsWith('image/')) {
    throw new HttpError(415, 'Send the photo as the request body with an image/* Content-Type');
  }

  const buffer = await readRawBody(req, MAX_PHOTO_BYTES);
  const type = detectImageType(buffer);
  if (!type) throw new HttpError(415, 'Photo must be a JPEG, PNG or WebP image');

  const fileName = `${namePrefix}-${Date.now()}.${type}`;
  await writeFile(path.join(config.uploadsDir, fileName), buffer);
  return UPLOAD_PREFIX + fileName;
}

function getAnimalOr404(id) {
  const animal = db.prepare('SELECT * FROM animals WHERE id = ?').get(id);
  if (!animal) throw new HttpError(404, `No animal found with id ${id}`);
  return animal;
}

// POST /api/animals/:id/photo — body is the raw image (Content-Type image/...).
photosRouter.post('/api/animals/:id/photo', requireAuth, async (req, res, ctx) => {
  const id = parseId(ctx.params.id, 'animal id');
  const animal = getAnimalOr404(id);
  const photoUrl = await saveUploadedPhoto(req, String(id));

  db.prepare(
    "UPDATE animals SET photo_url = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
  ).run(photoUrl, id);
  removeUploadedPhoto(animal.photo_url);

  ctx.sendJson(200, { animal: getAnimalOr404(id) });
});

// DELETE /api/animals/:id/photo — removes the animal's photo.
photosRouter.delete('/api/animals/:id/photo', requireAuth, async (req, res, ctx) => {
  const id = parseId(ctx.params.id, 'animal id');
  const animal = getAnimalOr404(id);

  db.prepare(
    "UPDATE animals SET photo_url = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
  ).run(id);
  removeUploadedPhoto(animal.photo_url);

  ctx.sendJson(200, { animal: getAnimalOr404(id) });
});

// GET /uploads/:file — public, so the website can show photos without a login.
photosRouter.get('/uploads/:file', async (req, res, ctx) => {
  const fileName = ctx.params.file;
  const filePath = path.join(config.uploadsDir, fileName);
  if (!FILE_NAME.test(fileName) || !existsSync(filePath)) {
    throw new HttpError(404, 'Photo not found');
  }

  const data = await readFile(filePath);
  res.writeHead(200, {
    'Content-Type': CONTENT_TYPES[path.extname(fileName).slice(1)],
    'Content-Length': data.length,
    // File names are unique per upload, so browsers can keep them forever.
    'Cache-Control': 'public, max-age=31536000, immutable',
  });
  res.end(data);
});
