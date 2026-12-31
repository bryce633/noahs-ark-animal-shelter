// End-to-end smoke tests that exercise the real HTTP layer (no mocking) —
// they spin up the actual server on an ephemeral port against a throwaway
// SQLite file, then drive it with fetch requests the way a real client
// would. Run with: npm test

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const tempDir = mkdtempSync(path.join(tmpdir(), 'adoption-center-test-'));
process.env.DATABASE_PATH = path.join(tempDir, 'test.sqlite');
process.env.UPLOADS_DIR = path.join(tempDir, 'uploads');
process.env.AUTH_SECRET = 'test-secret';
process.env.AUTH_TOKEN_TTL_SECONDS = '3600';

// Imported dynamically so the env vars above are in place before
// config.js / db.js read them.
const { handleRequest } = await import('../src/app.js');

let server;
let baseUrl;

before(async () => {
  server = http.createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
      console.error(err);
      res.writeHead(500).end();
    });
  });
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(tempDir, { recursive: true, force: true });
});

async function api(method, pathAndQuery, { token, body } = {}) {
  const res = await fetch(`${baseUrl}${pathAndQuery}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : undefined;
  return { status: res.status, json };
}

let adminToken;
let animalId;
let personId;

test('health check responds ok', async () => {
  const { status, json } = await api('GET', '/api/health');
  assert.equal(status, 200);
  assert.equal(json.status, 'ok');
});

test('unauthenticated requests to protected routes are rejected', async () => {
  const { status } = await api('GET', '/api/animals');
  assert.equal(status, 401);
});

test('the first registration bootstraps an admin with no auth required', async () => {
  const { status, json } = await api('POST', '/api/auth/register', {
    body: { username: 'admin', password: 'super-secret-1', email: 'admin@example.com' },
  });
  assert.equal(status, 201);
  assert.equal(json.user.role, 'ADMIN');
});

test('a second registration requires an authenticated admin', async () => {
  const { status } = await api('POST', '/api/auth/register', {
    body: { username: 'someone-else', password: 'super-secret-2' },
  });
  assert.equal(status, 401);
});

test('login with correct credentials returns a token', async () => {
  const { status, json } = await api('POST', '/api/auth/login', {
    body: { username: 'admin', password: 'super-secret-1' },
  });
  assert.equal(status, 200);
  assert.ok(json.token);
  adminToken = json.token;
});

test('login with wrong password is rejected', async () => {
  const { status } = await api('POST', '/api/auth/login', {
    body: { username: 'admin', password: 'wrong-password' },
  });
  assert.equal(status, 401);
});

test('creating a person', async () => {
  const { status, json } = await api('POST', '/api/people', {
    token: adminToken,
    body: { firstName: 'Jamie', lastName: 'Rivera', email: 'jamie@example.com' },
  });
  assert.equal(status, 201);
  personId = json.person.id;
});

test('creating an animal validates required fields', async () => {
  const { status, json } = await api('POST', '/api/animals', {
    token: adminToken,
    body: { name: 'Colby' }, // missing species
  });
  assert.equal(status, 422);
  assert.match(json.error, /species/);
});

test('creating an animal succeeds with valid data', async () => {
  const { status, json } = await api('POST', '/api/animals', {
    token: adminToken,
    body: { name: 'Colby', species: 'DOG', breed: 'Golden Retriever mix', sex: 'MALE' },
  });
  assert.equal(status, 201);
  assert.equal(json.animal.name, 'Colby');
  assert.equal(json.animal.status, 'INTAKE');
  animalId = json.animal.id;
});

test('recording an intake sets the animal to INTAKE with an intake date', async () => {
  const { status, json } = await api('POST', `/api/animals/${animalId}/intake`, {
    token: adminToken,
    body: { intakeDate: '2026-09-01', intakeType: 'STRAY', source: 'Found near the park' },
  });
  assert.equal(status, 201);
  assert.equal(json.intakeRecord.intake_type, 'STRAY');
});

test('adding a medical record', async () => {
  const { status, json } = await api('POST', `/api/animals/${animalId}/medical`, {
    token: adminToken,
    body: { type: 'EXAM', description: 'Intake wellness exam', veterinarian: 'Dr. Patel' },
  });
  assert.equal(status, 201);
  assert.equal(json.medicalRecord.type, 'EXAM');
});

test('marking an animal available, then starting and ending a foster assignment', async () => {
  await api('PATCH', `/api/animals/${animalId}`, { token: adminToken, body: { status: 'AVAILABLE' } });

  const started = await api('POST', `/api/animals/${animalId}/foster`, {
    token: adminToken,
    body: { personId, startDate: '2026-09-05' },
  });
  assert.equal(started.status, 201);

  const animalWhileFostered = await api('GET', `/api/animals/${animalId}`, { token: adminToken });
  assert.equal(animalWhileFostered.json.animal.status, 'FOSTERED');

  const ended = await api('PATCH', `/api/foster/${started.json.fosterAssignment.id}`, {
    token: adminToken,
    body: { endDate: '2026-09-10' },
  });
  assert.equal(ended.status, 200);

  const animalAfterFoster = await api('GET', `/api/animals/${animalId}`, { token: adminToken });
  assert.equal(animalAfterFoster.json.animal.status, 'AVAILABLE');
});

test('submitting an application and finalizing an adoption', async () => {
  const application = await api('POST', `/api/animals/${animalId}/applications`, {
    token: adminToken,
    body: { personId, notes: 'Great fit.' },
  });
  assert.equal(application.status, 201);

  const adoption = await api('POST', `/api/animals/${animalId}/adopt`, {
    token: adminToken,
    body: { personId, applicationId: application.json.application.id, fee: 75 },
  });
  assert.equal(adoption.status, 201);

  const animalAfterAdoption = await api('GET', `/api/animals/${animalId}`, { token: adminToken });
  assert.equal(animalAfterAdoption.json.animal.status, 'ADOPTED');
  assert.equal(animalAfterAdoption.json.animal.applications[0].status, 'APPROVED');

  const secondAttempt = await api('POST', `/api/animals/${animalId}/adopt`, {
    token: adminToken,
    body: { personId },
  });
  assert.equal(secondAttempt.status, 409);
});

test('dashboard stats reflect the seeded activity', async () => {
  const { status, json } = await api('GET', '/api/dashboard/stats', { token: adminToken });
  assert.equal(status, 200);
  assert.ok(Array.isArray(json.animalsByStatus));
  assert.equal(json.adoptionsThisMonth >= 0, true);
});

test('a non-admin cannot delete an animal', async () => {
  await api('POST', '/api/auth/register', {
    token: adminToken,
    body: { username: 'staffer', password: 'super-secret-3', role: 'STAFF' },
  });
  const staffLogin = await api('POST', '/api/auth/login', {
    body: { username: 'staffer', password: 'super-secret-3' },
  });

  const { status } = await api('DELETE', `/api/animals/${animalId}`, { token: staffLogin.json.token });
  assert.equal(status, 403);
});

test('an admin can delete an animal, and its photo is removed too', async () => {
  const created = await api('POST', '/api/animals', {
    token: adminToken,
    body: { name: 'Temporary', species: 'DOG', status: 'AVAILABLE' },
  });
  const id = created.json.animal.id;
  const uploaded = await upload(id, tinyPng, 'image/png', adminToken);
  const photoUrl = uploaded.json.animal.photo_url;

  const deleted = await api('DELETE', `/api/animals/${id}`, { token: adminToken });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.json.deleted, true);
  assert.equal((await api('GET', `/api/animals/${id}`, { token: adminToken })).status, 404);
  assert.equal((await fetch(`${baseUrl}${photoUrl}`)).status, 404);
});

test('the public animals route lists only available animals, without login or private fields', async () => {
  const available = await api('POST', '/api/animals', {
    token: adminToken,
    body: { name: 'Luna', species: 'CAT', status: 'AVAILABLE', microchipId: 'CHIP-123' },
  });
  await api('POST', '/api/animals', {
    token: adminToken,
    body: { name: 'Hidden', species: 'DOG', status: 'MEDICAL_HOLD' },
  });

  const { status, json } = await api('GET', '/api/public/animals');
  assert.equal(status, 200);

  const names = json.animals.map((animal) => animal.name);
  assert.ok(names.includes('Luna'));
  assert.ok(!names.includes('Hidden'));
  assert.ok(!names.includes('Colby')); // adopted earlier in this suite

  const luna = json.animals.find((animal) => animal.name === 'Luna');
  assert.equal(luna.microchip_id, undefined);
  assert.equal(luna.status, undefined);

  const single = await api('GET', `/api/public/animals/${available.json.animal.id}`);
  assert.equal(single.status, 200);
  assert.equal(single.json.animal.name, 'Luna');
});

test('the public animals route hides animals that are not available', async () => {
  const { status } = await api('GET', `/api/public/animals/${animalId}`);
  assert.equal(status, 404);
});

// A real 1x1 PNG.
const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

async function upload(id, body, contentType, token) {
  const res = await fetch(`${baseUrl}/api/animals/${id}/photo`, {
    method: 'POST',
    headers: { 'Content-Type': contentType, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body,
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : undefined };
}

test('uploading, serving, and removing an animal photo', async () => {
  const created = await api('POST', '/api/animals', {
    token: adminToken,
    body: { name: 'Pixel', species: 'CAT', status: 'AVAILABLE' },
  });
  const id = created.json.animal.id;

  const unauthenticated = await upload(id, tinyPng, 'image/png');
  assert.equal(unauthenticated.status, 401);

  const notAnImage = await upload(id, Buffer.from('not really a picture'), 'image/png', adminToken);
  assert.equal(notAnImage.status, 415);

  const uploaded = await upload(id, tinyPng, 'image/png', adminToken);
  assert.equal(uploaded.status, 200);
  const photoUrl = uploaded.json.animal.photo_url;
  assert.match(photoUrl, /^\/uploads\/\d+-\d+\.png$/);

  const served = await fetch(`${baseUrl}${photoUrl}`);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.ok(Buffer.from(await served.arrayBuffer()).equals(tinyPng));

  const publicList = await api('GET', '/api/public/animals');
  assert.equal(publicList.json.animals.find((a) => a.id === id).photo_url, photoUrl);

  const removed = await api('DELETE', `/api/animals/${id}/photo`, { token: adminToken });
  assert.equal(removed.status, 200);
  assert.equal(removed.json.animal.photo_url, null);
  assert.equal((await fetch(`${baseUrl}${photoUrl}`)).status, 404);
});

test('photo file names that try to leave the uploads folder are refused', async () => {
  const res = await fetch(`${baseUrl}/uploads/..%2F..%2Fpackage.json`);
  assert.equal(res.status, 404);
});

test('an adoption fee can be set, shown publicly, and cleared', async () => {
  const created = await api('POST', '/api/animals', {
    token: adminToken,
    body: { name: 'Penny', species: 'DOG', status: 'AVAILABLE', adoptionFee: 125 },
  });
  assert.equal(created.status, 201);
  assert.equal(created.json.animal.adoption_fee, 125);
  const id = created.json.animal.id;

  const publicList = await api('GET', '/api/public/animals');
  assert.equal(publicList.json.animals.find((a) => a.id === id).adoption_fee, 125);

  const negative = await api('PATCH', `/api/animals/${id}`, { token: adminToken, body: { adoptionFee: -5 } });
  assert.equal(negative.status, 422);

  const cleared = await api('PATCH', `/api/animals/${id}`, { token: adminToken, body: { adoptionFee: null } });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.json.animal.adoption_fee, null);
});

test('the fee schedule starts with placeholder prices and can be updated by the admin', async () => {
  const initial = await api('GET', '/api/public/fees');
  assert.equal(initial.status, 200);
  assert.equal(initial.json.feeSchedule.dog.adult, 175);

  const schedule = {
    dog: { young: 300, adult: 200, senior: 80, youngUnderMonths: 6, seriorFromYears: 0, seniorFromYears: 8 },
    cat: { young: 120, adult: 90, senior: 40, youngUnderMonths: 12, seniorFromYears: 11 },
    other: 25,
  };

  const unauthenticated = await api('PUT', '/api/fees', { body: schedule });
  assert.equal(unauthenticated.status, 401);

  const saved = await api('PUT', '/api/fees', { token: adminToken, body: schedule });
  assert.equal(saved.status, 200);
  assert.equal(saved.json.feeSchedule.dog.adult, 200);
  assert.equal(saved.json.feeSchedule.dog.seriorFromYears, undefined); // unknown keys are dropped

  const publicView = await api('GET', '/api/public/fees');
  assert.deepEqual(publicView.json.feeSchedule, saved.json.feeSchedule);

  const badPrice = await api('PUT', '/api/fees', {
    token: adminToken,
    body: { ...schedule, cat: { ...schedule.cat, adult: -1 } },
  });
  assert.equal(badPrice.status, 422);

  const badAges = await api('PUT', '/api/fees', {
    token: adminToken,
    body: { ...schedule, dog: { ...schedule.dog, youngUnderMonths: 24, seniorFromYears: 1 } },
  });
  assert.equal(badAges.status, 422);
});

test('a new database starts with no campaigns', async () => {
  const { status, json } = await api('GET', '/api/public/campaigns');
  assert.equal(status, 200);
  assert.deepEqual(json.campaigns, []);
});

test('the admin can add, feature, hide, edit and delete campaigns', async () => {
  const unauthenticated = await api('POST', '/api/campaigns', { body: { title: 'Nope' } });
  assert.equal(unauthenticated.status, 401);

  const missingTitle = await api('POST', '/api/campaigns', { token: adminToken, body: { description: 'x' } });
  assert.equal(missingTitle.status, 422);

  const created = await api('POST', '/api/campaigns', {
    token: adminToken,
    body: { title: 'Winter Blanket Drive', description: 'Warm bedding for every kennel.', isFeatured: true },
  });
  assert.equal(created.status, 201);
  const id = created.json.campaign.id;
  assert.equal(created.json.campaign.is_visible, 1);

  // Featuring the new one un-features the old one, and new campaigns go last.
  let shown = (await api('GET', '/api/public/campaigns')).json.campaigns;
  assert.deepEqual(shown.filter((c) => c.is_featured === 1).map((c) => c.id), [id]);
  assert.equal(shown.at(-1).id, id);

  const hidden = await api('PATCH', `/api/campaigns/${id}`, { token: adminToken, body: { isVisible: false } });
  assert.equal(hidden.status, 200);
  shown = (await api('GET', '/api/public/campaigns')).json.campaigns;
  assert.equal(shown.some((c) => c.id === id), false);
  const all = (await api('GET', '/api/campaigns', { token: adminToken })).json.campaigns;
  assert.equal(all.some((c) => c.id === id), true);

  const edited = await api('PATCH', `/api/campaigns/${id}`, {
    token: adminToken,
    body: { title: 'Blanket Drive', description: '', sortOrder: 0, isVisible: true },
  });
  assert.equal(edited.status, 200);
  assert.equal(edited.json.campaign.title, 'Blanket Drive');
  assert.equal(edited.json.campaign.description, null);
  assert.equal((await api('GET', '/api/public/campaigns')).json.campaigns[0].id, id);

  const badOrder = await api('PATCH', `/api/campaigns/${id}`, { token: adminToken, body: { sortOrder: 1.5 } });
  assert.equal(badOrder.status, 422);
  const badFlag = await api('PATCH', `/api/campaigns/${id}`, { token: adminToken, body: { isVisible: 'yes' } });
  assert.equal(badFlag.status, 422);

  const deleted = await api('DELETE', `/api/campaigns/${id}`, { token: adminToken });
  assert.equal(deleted.status, 200);
  assert.equal((await api('GET', `/api/campaigns/${id}`, { token: adminToken })).status, 404);
});

test('uploading and removing a campaign photo', async () => {
  const created = await api('POST', '/api/campaigns', { token: adminToken, body: { title: 'Photo Fund' } });
  const id = created.json.campaign.id;

  const res = await fetch(`${baseUrl}/api/campaigns/${id}/photo`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/png', Authorization: `Bearer ${adminToken}` },
    body: tinyPng,
  });
  assert.equal(res.status, 200);
  const photoUrl = (await res.json()).campaign.photo_url;
  assert.match(photoUrl, /^\/uploads\/campaign-\d+-\d+\.png$/);
  assert.equal((await fetch(`${baseUrl}${photoUrl}`)).status, 200);

  const removed = await api('DELETE', `/api/campaigns/${id}/photo`, { token: adminToken });
  assert.equal(removed.json.campaign.photo_url, null);
  assert.equal((await fetch(`${baseUrl}${photoUrl}`)).status, 404);

  await api('DELETE', `/api/campaigns/${id}`, { token: adminToken });
});

test('home page photos start as the originals, and can be replaced and put back', async () => {
  const start = await api('GET', '/api/public/site-photos');
  assert.equal(start.status, 200);
  assert.deepEqual(start.json.sitePhotos, { hero: null, mission: null, vision: null });

  const uploadSitePhoto = (slot, token) =>
    fetch(`${baseUrl}/api/site-photos/${slot}/photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: tinyPng,
    });

  assert.equal((await uploadSitePhoto('hero')).status, 401);
  assert.equal((await uploadSitePhoto('footer', adminToken)).status, 404);

  const first = await uploadSitePhoto('hero', adminToken);
  assert.equal(first.status, 200);
  const firstUrl = (await first.json()).sitePhotos.hero;
  assert.match(firstUrl, /^\/uploads\/site-hero-\d+\.png$/);
  assert.equal((await fetch(`${baseUrl}${firstUrl}`)).status, 200);

  // Replacing it deletes the old file; the other photos are left alone.
  await new Promise((resolve) => setTimeout(resolve, 5)); // a new file name
  const second = await uploadSitePhoto('hero', adminToken);
  const secondUrl = (await second.json()).sitePhotos.hero;
  assert.notEqual(secondUrl, firstUrl);
  assert.equal((await fetch(`${baseUrl}${firstUrl}`)).status, 404);
  const shown = await api('GET', '/api/public/site-photos');
  assert.deepEqual(shown.json.sitePhotos, { hero: secondUrl, mission: null, vision: null });

  const reset = await api('DELETE', '/api/site-photos/hero/photo', { token: adminToken });
  assert.equal(reset.status, 200);
  assert.equal(reset.json.sitePhotos.hero, null);
  assert.equal((await fetch(`${baseUrl}${secondUrl}`)).status, 404);
});
