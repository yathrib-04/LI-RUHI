-- People. google_id may be empty later, for those who sign in with an email and password.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  google_id TEXT UNIQUE,
  email TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

