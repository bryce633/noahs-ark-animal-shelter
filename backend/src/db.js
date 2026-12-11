// Database layer. Uses Node's built-in SQLite module (node:sqlite) so this
// project runs with zero external dependencies — just Node.js 22.5+.
//
// node:sqlite is still marked experimental by Node itself; the warning it
// prints on startup is expected and harmless for this app's purposes.

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

mkdirSync(path.dirname(config.databasePath), { recursive: true });

export const db = new DatabaseSync(config.databasePath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = DELETE;');
// Note: intentionally NOT using WAL journal mode, and explicitly using
// EXCLUSIVE locking mode. WAL relies on shared memory (mmap) between the
// database file and a -shm sidecar file, and normal SQLite locking relies
// on POSIX byte-range locks that get upgraded/downgraded as reads and
// writes happen — several synced or virtual filesystems (iCloud Drive,
// Dropbox/OneDrive-managed folders, some network and virtualized mounts)
// don't support those lock transitions properly and fail with a bare
// "disk I/O error" the moment SQLite tries to write. EXCLUSIVE locking
// mode takes one lock for the life of the connection instead of juggling
// locks per-statement, which sidesteps that problem. This is safe here
// because this app only ever opens the database from a single process at
// a time (the server, or a one-off script like the seed script) — it was
// never going to be accessed by multiple processes concurrently anyway.
db.exec('PRAGMA locking_mode = EXCLUSIVE;');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  email         TEXT,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'STAFF' CHECK (role IN ('ADMIN', 'STAFF')),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS people (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  last_name  TEXT NOT NULL,
  email      TEXT,
  phone      TEXT,
  address    TEXT,
  notes      TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS animals (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  species       TEXT NOT NULL,
  breed         TEXT,
  sex           TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (sex IN ('MALE', 'FEMALE', 'UNKNOWN')),
  birth_date    TEXT,
  is_age_estimated INTEGER NOT NULL DEFAULT 0,
  color         TEXT,
  weight_lbs    REAL,
  microchip_id  TEXT,
  status        TEXT NOT NULL DEFAULT 'INTAKE' CHECK (
                  status IN ('INTAKE', 'AVAILABLE', 'PENDING', 'FOSTERED', 'ADOPTED', 'MEDICAL_HOLD', 'RETURNED', 'DECEASED')
                ),
  description   TEXT,
  photo_url     TEXT,
  adoption_fee  REAL,
  intake_date   TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS intake_records (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  animal_id   INTEGER NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
  intake_date TEXT NOT NULL,
  intake_type TEXT NOT NULL CHECK (intake_type IN ('STRAY', 'SURRENDER', 'TRANSFER', 'BORN_IN_CARE', 'RETURN')),
  source      TEXT,
  notes       TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS medical_records (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  animal_id      INTEGER NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
  record_date    TEXT NOT NULL,
  type           TEXT NOT NULL CHECK (type IN ('VACCINATION', 'EXAM', 'SURGERY', 'TREATMENT', 'TEST', 'OTHER')),
  description    TEXT NOT NULL,
  veterinarian   TEXT,
  next_due_date  TEXT,
  notes          TEXT,
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS foster_assignments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  animal_id  INTEGER NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
  person_id  INTEGER NOT NULL REFERENCES people(id) ON DELETE RESTRICT,
  start_date TEXT NOT NULL,
  end_date   TEXT,
  notes      TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS adoption_applications (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  animal_id      INTEGER NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
  person_id      INTEGER NOT NULL REFERENCES people(id) ON DELETE RESTRICT,
  submitted_date TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'DENIED', 'WITHDRAWN')),
  notes          TEXT,
  decision_date  TEXT,
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS adoptions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  animal_id     INTEGER NOT NULL UNIQUE REFERENCES animals(id) ON DELETE RESTRICT,
  person_id     INTEGER NOT NULL REFERENCES people(id) ON DELETE RESTRICT,
  application_id INTEGER REFERENCES adoption_applications(id) ON DELETE SET NULL,
  adoption_date TEXT NOT NULL,
  fee           REAL,
  notes         TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Fundraising campaigns on the website's Campaigns page. The featured one is
-- shown large at the top; is_visible = 0 hides a campaign without deleting it.
CREATE TABLE IF NOT EXISTS campaigns (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT,
  photo_url   TEXT,
  is_featured INTEGER NOT NULL DEFAULT 0,
  is_visible  INTEGER NOT NULL DEFAULT 1,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_animals_status ON animals(status);
CREATE INDEX IF NOT EXISTS idx_animals_species ON animals(species);
CREATE INDEX IF NOT EXISTS idx_intake_animal ON intake_records(animal_id);
CREATE INDEX IF NOT EXISTS idx_medical_animal ON medical_records(animal_id);
CREATE INDEX IF NOT EXISTS idx_foster_animal ON foster_assignments(animal_id);
CREATE INDEX IF NOT EXISTS idx_foster_person ON foster_assignments(person_id);
CREATE INDEX IF NOT EXISTS idx_applications_animal ON adoption_applications(animal_id);
CREATE INDEX IF NOT EXISTS idx_applications_person ON adoption_applications(person_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON adoption_applications(status);
CREATE INDEX IF NOT EXISTS idx_adoptions_person ON adoptions(person_id);
`;

// Columns added after a database may already exist. CREATE TABLE IF NOT EXISTS
// skips existing tables, so each one is added here when it's missing.
const ADDED_COLUMNS = [{ table: 'animals', column: 'adoption_fee', type: 'REAL' }];

// The campaigns the website showed before they could be edited in the admin
// side. Added once, when the campaigns table is first created; after that
// the admin's changes (including deleting them) are kept.
const STARTER_CAMPAIGNS = [
  {
    title: "Help Noah's Ark Open Its Doors!",
    description:
      "We're raising money to finish our building, buy supplies, and open as Colby's safe haven for dogs and cats.",
    photoUrl: '/images/cat.png',
    isFeatured: 1,
  },
  {
    title: 'Kennel Fund',
    description: 'Help us build safe, comfortable kennels for 20 dogs.',
    photoUrl: '/images/dog.png',
    isFeatured: 0,
  },
  {
    title: 'Cat Room Fund',
    description: 'A cozy, quiet room with climbing towers for our cats.',
    photoUrl: '/images/cat.png',
    isFeatured: 0,
  },
  {
    title: 'Spay & Neuter Fund',
    description: 'Help prevent pet overpopulation in rural Kansas.',
    photoUrl: '/images/dog.png',
    isFeatured: 0,
  },
];

function tableExists(name) {
  return Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name));
}

export function initSchema() {
  const hadCampaigns = tableExists('campaigns');
  db.exec(SCHEMA);

  if (!hadCampaigns) {
    const insert = db.prepare(
      'INSERT INTO campaigns (title, description, photo_url, is_featured, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    STARTER_CAMPAIGNS.forEach((campaign, index) => {
      insert.run(campaign.title, campaign.description, campaign.photoUrl, campaign.isFeatured, index + 1);
    });
  }

  for (const { table, column, type } of ADDED_COLUMNS) {
    const existing = db.prepare(`PRAGMA table_info(${table})`).all().map((row) => row.name);
    if (!existing.includes(column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
    }
  }
}

initSchema();
