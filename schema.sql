-- Be Ene / Be Ante — Cloudflare D1 (SQLite) Schema

CREATE TABLE IF NOT EXISTS friends (
  user_id INTEGER NOT NULL,
  friend_id INTEGER NOT NULL,
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, friend_id)
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_user_id INTEGER NOT NULL,
  to_user_id INTEGER NOT NULL,
  amount REAL NOT NULL CHECK (amount > 0),
  direction TEXT NOT NULL CHECK (direction IN ('BE_ENE', 'BE_ANTE')),
  tag TEXT NOT NULL CHECK (tag IN ('Cafe', 'Snack', 'Ride', 'Loan', 'Other')),
  note TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL CHECK (type IN ('ENTRY', 'SETTLEMENT')),
  is_cancelled INTEGER NOT NULL DEFAULT 0 CHECK (is_cancelled IN (0, 1)),
  client_request_id TEXT,
  group_tx_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Persists multi-step conversation state (/add, /split) across stateless Worker requests.
CREATE TABLE IF NOT EXISTS user_state (
  user_id INTEGER PRIMARY KEY,
  state_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_friends_user
  ON friends (user_id, display_name);

CREATE INDEX IF NOT EXISTS idx_transactions_pair
  ON transactions (from_user_id, to_user_id, id DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_user_client_request
  ON transactions (from_user_id, client_request_id)
  WHERE client_request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_group_tx
  ON transactions (group_tx_id)
  WHERE group_tx_id IS NOT NULL;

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
