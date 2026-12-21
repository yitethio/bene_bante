-- Migration 0002: Support shared group_tx_id for Split Bill entries

ALTER TABLE transactions ADD COLUMN group_tx_id TEXT;

CREATE INDEX IF NOT EXISTS idx_transactions_group_tx
  ON transactions (group_tx_id)
  WHERE group_tx_id IS NOT NULL;
