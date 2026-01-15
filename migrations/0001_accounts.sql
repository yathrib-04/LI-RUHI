-- People. google_id may be empty later, for those who sign in with an email and password.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  google_id TEXT UNIQUE,
  email TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- One row for each device that is signed in. Only a fingerprint of the key is kept,
-- so a copy of this table cannot be used to sign in.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
