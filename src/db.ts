import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { CreateTransactionInput, FriendRecord, TransactionRecord } from './types';

export interface UserProfile {
  id: number;
  firstName: string;
}

/**
 * Storage abstraction so SQLite can later be swapped to Postgres or Cloudflare D1
 * without changing bot handlers or ledger domain math.
 */
export interface LedgerDatabase {
  init(): void;
  linkFriends(userA: UserProfile, userB: UserProfile): { alreadyLinked: boolean };
  updateDisplayName(userId: number, firstName: string): void;
  getFriends(userId: number): FriendRecord[];
  getFriend(userId: number, friendId: number): FriendRecord | undefined;
  createTransaction(input: CreateTransactionInput): TransactionRecord;
  getTransactionsBetween(userId: number, friendId: number, limit?: number): TransactionRecord[];
  getAllTransactionsForUser(userId: number): TransactionRecord[];
  getLatestActiveTransaction(userId: number, friendId: number): TransactionRecord | undefined;
  cancelTransaction(txId: number, userId: number, friendId: number): TransactionRecord | undefined;
  close(): void;
}

export class SqliteLedgerDb implements LedgerDatabase {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      const dir = path.dirname(dbPath);
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
  }

  init(): void {
    this.db.exec(`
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
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_friends_user
        ON friends (user_id, display_name);

      CREATE INDEX IF NOT EXISTS idx_transactions_pair
        ON transactions (from_user_id, to_user_id, id DESC);
    `);
  }

  linkFriends(userA: UserProfile, userB: UserProfile): { alreadyLinked: boolean } {
    const tx = this.db.transaction(() => {
      const existing = this.db
        .prepare('SELECT 1 FROM friends WHERE user_id = ? AND friend_id = ?')
        .get(userA.id, userB.id);

      const upsert = this.db.prepare(`
        INSERT INTO friends (user_id, friend_id, display_name)
        VALUES (?, ?, ?)
        ON CONFLICT(user_id, friend_id) DO UPDATE SET
          display_name = excluded.display_name
      `);

      upsert.run(userA.id, userB.id, userB.firstName);
      upsert.run(userB.id, userA.id, userA.firstName);

      return { alreadyLinked: Boolean(existing) };
    });

    return tx();
  }

  updateDisplayName(userId: number, firstName: string): void {
    this.db
      .prepare('UPDATE friends SET display_name = ? WHERE friend_id = ? AND display_name != ?')
      .run(firstName, userId, firstName);
  }

  getFriends(userId: number): FriendRecord[] {
    return this.db
      .prepare(
        `SELECT user_id, friend_id, display_name, created_at
         FROM friends
         WHERE user_id = ?
         ORDER BY LOWER(display_name) ASC, friend_id ASC`
      )
      .all(userId) as FriendRecord[];
  }

  getFriend(userId: number, friendId: number): FriendRecord | undefined {
    return this.db
      .prepare(
        `SELECT user_id, friend_id, display_name, created_at
         FROM friends
         WHERE user_id = ? AND friend_id = ?`
      )
      .get(userId, friendId) as FriendRecord | undefined;
  }

  createTransaction(input: CreateTransactionInput): TransactionRecord {
    const result = this.db
      .prepare(
        `INSERT INTO transactions (from_user_id, to_user_id, amount, direction, tag, note, type)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.from_user_id,
        input.to_user_id,
        input.amount,
        input.direction,
        input.tag,
        input.note,
        input.type
      );

    return this.db
      .prepare('SELECT * FROM transactions WHERE id = ?')
      .get(result.lastInsertRowid) as TransactionRecord;
  }

  getTransactionsBetween(userId: number, friendId: number, limit?: number): TransactionRecord[] {
    if (limit !== undefined) {
      return this.db
        .prepare(
          `SELECT *
           FROM transactions
           WHERE (from_user_id = ? AND to_user_id = ?)
              OR (from_user_id = ? AND to_user_id = ?)
           ORDER BY id DESC
           LIMIT ?`
        )
        .all(userId, friendId, friendId, userId, limit) as TransactionRecord[];
    }

    return this.db
      .prepare(
        `SELECT *
         FROM transactions
         WHERE (from_user_id = ? AND to_user_id = ?)
            OR (from_user_id = ? AND to_user_id = ?)
         ORDER BY id DESC`
      )
      .all(userId, friendId, friendId, userId) as TransactionRecord[];
  }

  getAllTransactionsForUser(userId: number): TransactionRecord[] {
    return this.db
      .prepare(
        `SELECT *
         FROM transactions
         WHERE from_user_id = ? OR to_user_id = ?
         ORDER BY id DESC`
      )
      .all(userId, userId) as TransactionRecord[];
  }

  getLatestActiveTransaction(userId: number, friendId: number): TransactionRecord | undefined {
    return this.db
      .prepare(
        `SELECT *
         FROM transactions
         WHERE ((from_user_id = ? AND to_user_id = ?)
             OR (from_user_id = ? AND to_user_id = ?))
           AND is_cancelled = 0
         ORDER BY id DESC
         LIMIT 1`
      )
      .get(userId, friendId, friendId, userId) as TransactionRecord | undefined;
  }

  cancelTransaction(txId: number, userId: number, friendId: number): TransactionRecord | undefined {
    const info = this.db
      .prepare(
        `UPDATE transactions
         SET is_cancelled = 1
         WHERE id = ?
           AND is_cancelled = 0
           AND ((from_user_id = ? AND to_user_id = ?)
             OR (from_user_id = ? AND to_user_id = ?))`
      )
      .run(txId, userId, friendId, friendId, userId);

    if (info.changes === 0) {
      return undefined;
    }

    return this.db
      .prepare('SELECT * FROM transactions WHERE id = ?')
      .get(txId) as TransactionRecord;
  }

  close(): void {
    this.db.close();
  }
}

export function createDatabase(dbPath = process.env.DB_PATH || './data/ledger.db'): LedgerDatabase {
  const db = new SqliteLedgerDb(dbPath);
  db.init();
  return db;
}
