import { Router, HttpError } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';
import { db } from '../db.js';

// The shelter's adoption fee schedule: a price for young, adult and senior
// dogs and cats (with the ages that separate them) plus one price for other
// animals. The website works out each pet's fee from it; a pet's own
// adoption_fee, when set, is a special price that overrides the schedule.
export const feesRouter = new Router();

// Placeholder prices until the shelter confirms its real ones.
export const DEFAULT_FEE_SCHEDULE = {
  dog: { young: 250, adult: 175, senior: 75, youngUnderMonths: 12, seniorFromYears: 7 },
  cat: { young: 150, adult: 100, senior: 50, youngUnderMonths: 12, seniorFromYears: 10 },
  other: 50,
};

const SETTING_KEY = 'feeSchedule';

export function getFeeSchedule() {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(SETTING_KEY);
  return row ? JSON.parse(row.value) : DEFAULT_FEE_SCHEDULE;
}

function money(value, field) {
  const num = Number(value);
  if (value === null || value === '' || !Number.isFinite(num) || num < 0 || num > 100000) {
    throw new HttpError(422, `Invalid "${field}": must be a number from 0 to 100000`);
  }
  return Math.round(num * 100) / 100;
}

function wholeNumber(value, field, min, max) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new HttpError(422, `Invalid "${field}": must be a whole number from ${min} to ${max}`);
  }
  return num;
}

function validateSpecies(input, name) {
  if (!input || typeof input !== 'object') throw new HttpError(422, `Invalid "${name}": missing`);
  const schedule = {
    young: money(input.young, `${name}.young`),
    adult: money(input.adult, `${name}.adult`),
    senior: money(input.senior, `${name}.senior`),
    youngUnderMonths: wholeNumber(input.youngUnderMonths, `${name}.youngUnderMonths`, 1, 60),
    seniorFromYears: wholeNumber(input.seniorFromYears, `${name}.seniorFromYears`, 1, 30),
  };
  if (schedule.seniorFromYears * 12 <= schedule.youngUnderMonths) {
    throw new HttpError(422, `Invalid "${name}": senior age must be older than the young age`);
  }
  return schedule;
}

// GET /api/public/fees — public, so the Adopt page can show the schedule.
feesRouter.get('/api/public/fees', async (req, res, ctx) => {
  ctx.sendJson(200, { feeSchedule: getFeeSchedule() });
});

// PUT /api/fees — replace the whole schedule.
feesRouter.put('/api/fees', requireAuth, async (req, res, ctx) => {
  const schedule = {
    dog: validateSpecies(ctx.body?.dog, 'dog'),
    cat: validateSpecies(ctx.body?.cat, 'cat'),
    other: money(ctx.body?.other, 'other'),
  };

  db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
  ).run(SETTING_KEY, JSON.stringify(schedule));

  ctx.sendJson(200, { feeSchedule: schedule });
});
