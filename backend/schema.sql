CREATE TABLE IF NOT EXISTS organizer_inquiries (
  id INTEGER PRIMARY KEY,
  organizer TEXT NOT NULL,
  event TEXT NOT NULL,
  contact TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS inquiries_by_contact ON organizer_inquiries (contact COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS contact_attempts (
  created_at INTEGER NOT NULL
);
