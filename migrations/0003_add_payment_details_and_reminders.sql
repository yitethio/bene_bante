-- Payment details a user saves once and reuses in "Remind friend" nudges.
CREATE TABLE IF NOT EXISTS payment_details (
  user_id INTEGER PRIMARY KEY,
  method TEXT NOT NULL CHECK (method IN ('telebirr', 'cbe')),
  account TEXT NOT NULL,
  account_name TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Last nudge per (user, friend), used to stop reminder spam.
CREATE TABLE IF NOT EXISTS reminders (
  user_id INTEGER NOT NULL,
  friend_id INTEGER NOT NULL,
  last_sent_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, friend_id)
);
