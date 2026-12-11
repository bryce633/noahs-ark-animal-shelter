import { Router, HttpError } from '../lib/http.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { requireString, optionalString, parseId } from '../lib/validate.js';
import { db } from '../db.js';
import { removeUploadedPhoto, saveUploadedPhoto } from './photos.js';

// Fundraising campaigns shown on the website's Campaigns page, edited from
// the admin side. At most one campaign is featured (shown large at the top
// of the page); hidden campaigns stay saved but don't appear on the website.
export const campaignsRouter = new Router();

const PUBLIC_COLUMNS = 'id, title, description, photo_url, is_featured';
const ORDER = 'ORDER BY sort_order, id';

function getCampaignOr404(id) {
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id);
  if (!campaign) throw new HttpError(404, `No campaign found with id ${id}`);
  return campaign;
}

function optionalBoolean(body, field) {
  const value = body?.[field];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'boolean') throw new HttpError(422, `Invalid "${field}": must be true or false`);
  return value;
}

function optionalSortOrder(body) {
  const value = body?.sortOrder;
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0 || num > 999) {
    throw new HttpError(422, 'Invalid "sortOrder": must be a whole number from 0 to 999');
  }
  return num;
}

// Only one campaign can be featured, so featuring one un-features the rest.
function unfeatureOthers(id) {
  db.prepare('UPDATE campaigns SET is_featured = 0 WHERE id != ? AND is_featured = 1').run(id);
}

// GET /api/public/campaigns — public, so the website can show them.
campaignsRouter.get('/api/public/campaigns', async (req, res, ctx) => {
  const campaigns = db.prepare(`SELECT ${PUBLIC_COLUMNS} FROM campaigns WHERE is_visible = 1 ${ORDER}`).all();
  ctx.sendJson(200, { campaigns });
});

// GET /api/campaigns — every campaign, hidden ones included.
campaignsRouter.get('/api/campaigns', requireAuth, async (req, res, ctx) => {
  const campaigns = db.prepare(`SELECT * FROM campaigns ${ORDER}`).all();
  ctx.sendJson(200, { campaigns });
});

// POST /api/campaigns
campaignsRouter.post('/api/campaigns', requireAuth, async (req, res, ctx) => {
  const title = requireString(ctx.body, 'title', { maxLength: 120 });
  const description = optionalString(ctx.body, 'description', { maxLength: 1000 });
  const isFeatured = optionalBoolean(ctx.body, 'isFeatured') ?? false;
  const isVisible = optionalBoolean(ctx.body, 'isVisible') ?? true;
  // New campaigns go last unless an order is given.
  const sortOrder =
    optionalSortOrder(ctx.body) ?? db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM campaigns').get().next;

  const result = db
    .prepare(
      `INSERT INTO campaigns (title, description, is_featured, is_visible, sort_order)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(title, description || null, isFeatured ? 1 : 0, isVisible ? 1 : 0, sortOrder);

  const id = Number(result.lastInsertRowid);
  if (isFeatured) unfeatureOthers(id);
  ctx.sendJson(201, { campaign: getCampaignOr404(id) });
});

// GET /api/campaigns/:id
campaignsRouter.get('/api/campaigns/:id', requireAuth, async (req, res, ctx) => {
  const id = parseId(ctx.params.id, 'campaign id');
  ctx.sendJson(200, { campaign: getCampaignOr404(id) });
});

// PATCH /api/campaigns/:id — partial update.
campaignsRouter.patch('/api/campaigns/:id', requireAuth, async (req, res, ctx) => {
  const id = parseId(ctx.params.id, 'campaign id');
  getCampaignOr404(id);

  const fields = [];
  const params = [];
  const setIfPresent = (column, value) => {
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      params.push(value);
    }
  };

  if (ctx.body?.title !== undefined) setIfPresent('title', requireString(ctx.body, 'title', { maxLength: 120 }));
  if (ctx.body?.description !== undefined) {
    // A blank description clears it.
    setIfPresent('description', optionalString(ctx.body, 'description', { maxLength: 1000 }) || null);
  }
  const isFeatured = optionalBoolean(ctx.body, 'isFeatured');
  if (isFeatured !== undefined) setIfPresent('is_featured', isFeatured ? 1 : 0);
  const isVisible = optionalBoolean(ctx.body, 'isVisible');
  if (isVisible !== undefined) setIfPresent('is_visible', isVisible ? 1 : 0);
  setIfPresent('sort_order', optionalSortOrder(ctx.body));

  if (fields.length === 0) throw new HttpError(422, 'No valid fields provided to update');

  fields.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
  params.push(id);
  db.prepare(`UPDATE campaigns SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  if (isFeatured) unfeatureOthers(id);

  ctx.sendJson(200, { campaign: getCampaignOr404(id) });
});

// DELETE /api/campaigns/:id (admin only — permanent)
campaignsRouter.delete('/api/campaigns/:id', requireAuth, requireAdmin, async (req, res, ctx) => {
  const id = parseId(ctx.params.id, 'campaign id');
  const campaign = getCampaignOr404(id);
  db.prepare('DELETE FROM campaigns WHERE id = ?').run(id);
  removeUploadedPhoto(campaign.photo_url);
  ctx.sendJson(200, { deleted: true });
});

// POST /api/campaigns/:id/photo — body is the raw image (Content-Type image/...).
campaignsRouter.post('/api/campaigns/:id/photo', requireAuth, async (req, res, ctx) => {
  const id = parseId(ctx.params.id, 'campaign id');
  const campaign = getCampaignOr404(id);
  const photoUrl = await saveUploadedPhoto(req, `campaign-${id}`);

  db.prepare(
    "UPDATE campaigns SET photo_url = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
  ).run(photoUrl, id);
  removeUploadedPhoto(campaign.photo_url);

  ctx.sendJson(200, { campaign: getCampaignOr404(id) });
});

// DELETE /api/campaigns/:id/photo — removes the campaign's photo.
campaignsRouter.delete('/api/campaigns/:id/photo', requireAuth, async (req, res, ctx) => {
  const id = parseId(ctx.params.id, 'campaign id');
  const campaign = getCampaignOr404(id);

  db.prepare(
    "UPDATE campaigns SET photo_url = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
  ).run(id);
  removeUploadedPhoto(campaign.photo_url);

  ctx.sendJson(200, { campaign: getCampaignOr404(id) });
});
