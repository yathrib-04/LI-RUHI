-- One row for each phone that wants a reminder: its push address, and when to send next.
CREATE TABLE reminders (
  id TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL,
  origin TEXT NOT NULL,
  time TEXT NOT NULL, -- "21:10", on the person's own clock
  zone TEXT NOT NULL, -- "Africa/Addis_Ababa"
  next_at INTEGER NOT NULL
);
CREATE INDEX reminders_next ON reminders (next_at);
