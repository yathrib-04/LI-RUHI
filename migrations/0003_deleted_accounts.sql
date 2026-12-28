-- Devices that were signed in to an account that has been deleted. When one of them
-- opens the app again, it is told to clear its pages. Nothing here says who it was.
CREATE TABLE ended (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  until INTEGER NOT NULL
);
