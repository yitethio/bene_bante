-- Migration 0001: Support idempotent Mini App entries via client_request_id

ALTER TABLE transactions ADD COLUMN client_request_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_user_client_request
  ON transactions (from_user_id, client_request_id)
  WHERE client_request_id IS NOT NULL;
