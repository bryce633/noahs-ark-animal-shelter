// Creates the first admin user (from .env / defaults). It adds no animals —
// the shelter adds its real pets on the admin side.
// Safe to re-run: it skips the admin user if it already exists.

import { db } from '../src/db.js';
import { config } from '../src/config.js';
import { hashPassword } from '../src/lib/auth.js';

function seedAdminUser() {
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(config.admin.username);
  if (existing) {
    console.log(`[seed] Admin user "${config.admin.username}" already exists — skipping.`);
    return;
  }

  db.prepare('INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)').run(
    config.admin.username,
    config.admin.email,
    hashPassword(config.admin.password),
    'ADMIN'
  );

  console.log(`[seed] Created admin user "${config.admin.username}".`);
  if (config.admin.password === 'change-me-now') {
    console.log('[seed] WARNING: using the default password — set ADMIN_PASSWORD in .env before real use.');
  }
}

seedAdminUser();
console.log('[seed] Done.');
