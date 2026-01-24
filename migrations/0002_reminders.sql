-- One row for each phone that wants a reminder: its push address, and when to send next.
CREATE TABLE reminders (
  id TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL,
  origin TEXT NOT NULL,
