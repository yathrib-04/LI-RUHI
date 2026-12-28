-- People who sign in with an email and a password. The password itself never reaches the
-- server (src/password.ts), and nobody has confirmed that the email is really theirs.
CREATE TABLE passwords (
  email TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL
);
CREATE INDEX users_email ON users (email);

-- How often someone tried, so passwords cannot be guessed. Holds only fingerprints.
CREATE TABLE tries (
  id TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  until INTEGER NOT NULL
);
