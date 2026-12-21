import {
  CreateMiniAppEntryInput,
  CreateMiniAppEntryResult,
  CreateSplitBillInput,
  CreateSplitBillResult,
  CreateTransactionInput,
  FriendDetailResult,
  FriendLedgerEntry,
  FriendRecord,
  PaymentDetails,
  PendingFlow,
  RecentEntryItem,
  SettleFriendInput,
  SettleFriendResult,
  SummaryBalanceItem,
  Tag,
  TransactionRecord,
} from './types';

export interface UserProfile {
  id: number;
  firstName: string;
}

/**
 * Async storage abstraction backed by Cloudflare D1 (serverless SQLite).
 */
export interface LedgerDatabase {
  linkFriends(userA: UserProfile, userB: UserProfile): Promise<{ alreadyLinked: boolean }>;
  updateDisplayName(userId: number, firstName: string): Promise<void>;
  getFriends(userId: number): Promise<FriendRecord[]>;
  getFriend(userId: number, friendId: number): Promise<FriendRecord | undefined>;
  createTransaction(input: CreateTransactionInput): Promise<TransactionRecord>;
  getTransactionsBetween(userId: number, friendId: number, limit?: number): Promise<TransactionRecord[]>;
  getAllTransactionsForUser(userId: number): Promise<TransactionRecord[]>;
  getLatestActiveTransaction(userId: number, friendId: number): Promise<TransactionRecord | undefined>;
  cancelTransaction(txId: number, userId: number, friendId: number): Promise<TransactionRecord | undefined>;
  getUserState(userId: number): Promise<PendingFlow>;
  setUserState(userId: number, state: PendingFlow): Promise<void>;
  getFriendBalanceSummary(userId: number): Promise<SummaryBalanceItem[]>;
  getRecentEntriesForUser(userId: number, limit?: number): Promise<RecentEntryItem[]>;
  getFriendDetail(userId: number, friendId: number): Promise<FriendDetailResult | null>;
  createMiniAppEntry(input: CreateMiniAppEntryInput): Promise<CreateMiniAppEntryResult>;
  createSplitBillEntries(input: CreateSplitBillInput): Promise<CreateSplitBillResult>;
  settleFriendBalance(input: SettleFriendInput): Promise<SettleFriendResult>;
  getPaymentDetails(userId: number): Promise<PaymentDetails | null>;
  savePaymentDetails(userId: number, details: PaymentDetails): Promise<void>;
  getLastReminderAt(userId: number, friendId: number): Promise<string | null>;
  markReminderSent(userId: number, friendId: number): Promise<void>;
}

function roundMoney(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export class D1LedgerDb implements LedgerDatabase {
  constructor(private readonly db: D1Database) {}

  async linkFriends(userA: UserProfile, userB: UserProfile): Promise<{ alreadyLinked: boolean }> {
    const existing = await this.db
      .prepare('SELECT 1 AS found FROM friends WHERE user_id = ? AND friend_id = ?')
      .bind(userA.id, userB.id)
      .first<{ found: number }>();

    const upsertSql = `
      INSERT INTO friends (user_id, friend_id, display_name)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id, friend_id) DO UPDATE SET
        display_name = excluded.display_name
    `;

    await this.db.batch([
      this.db.prepare(upsertSql).bind(userA.id, userB.id, userB.firstName),
      this.db.prepare(upsertSql).bind(userB.id, userA.id, userA.firstName),
    ]);

    return { alreadyLinked: Boolean(existing) };
  }

  async updateDisplayName(userId: number, firstName: string): Promise<void> {
    await this.db
      .prepare('UPDATE friends SET display_name = ? WHERE friend_id = ? AND display_name != ?')
      .bind(firstName, userId, firstName)
      .run();
  }

  async getFriends(userId: number): Promise<FriendRecord[]> {
    const { results } = await this.db
      .prepare(
        `SELECT user_id, friend_id, display_name, created_at
         FROM friends
         WHERE user_id = ?
         ORDER BY LOWER(display_name) ASC, friend_id ASC`
      )
      .bind(userId)
      .all<FriendRecord>();

    return results;
  }

  async getFriend(userId: number, friendId: number): Promise<FriendRecord | undefined> {
    const row = await this.db
      .prepare(
        `SELECT user_id, friend_id, display_name, created_at
         FROM friends
         WHERE user_id = ? AND friend_id = ?`
      )
      .bind(userId, friendId)
      .first<FriendRecord>();

    return row ?? undefined;
  }

  async createTransaction(input: CreateTransactionInput): Promise<TransactionRecord> {
    const result = await this.db
      .prepare(
        `INSERT INTO transactions
           (from_user_id, to_user_id, amount, direction, tag, note, type, client_request_id, group_tx_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        input.from_user_id,
        input.to_user_id,
        input.amount,
        input.direction,
        input.tag,
        input.note,
        input.type,
        input.client_request_id ?? null,
        input.group_tx_id ?? null
      )
      .run();

    const row = await this.db
      .prepare('SELECT * FROM transactions WHERE id = ?')
      .bind(result.meta.last_row_id)
      .first<TransactionRecord>();

    if (!row) {
      throw new Error('Failed to load newly inserted transaction');
    }
    return row;
  }

  async getTransactionsBetween(
    userId: number,
    friendId: number,
    limit?: number
  ): Promise<TransactionRecord[]> {
    if (limit !== undefined) {
      const { results } = await this.db
        .prepare(
          `SELECT *
           FROM transactions
           WHERE (from_user_id = ? AND to_user_id = ?)
              OR (from_user_id = ? AND to_user_id = ?)
           ORDER BY id DESC
           LIMIT ?`
        )
        .bind(userId, friendId, friendId, userId, limit)
        .all<TransactionRecord>();
      return results;
    }

    const { results } = await this.db
      .prepare(
        `SELECT *
         FROM transactions
         WHERE (from_user_id = ? AND to_user_id = ?)
            OR (from_user_id = ? AND to_user_id = ?)
         ORDER BY id DESC`
      )
      .bind(userId, friendId, friendId, userId)
      .all<TransactionRecord>();

    return results;
  }

  async getAllTransactionsForUser(userId: number): Promise<TransactionRecord[]> {
    const { results } = await this.db
      .prepare(
        `SELECT *
         FROM transactions
         WHERE from_user_id = ? OR to_user_id = ?
         ORDER BY id DESC`
      )
      .bind(userId, userId)
      .all<TransactionRecord>();

    return results;
  }

  async getLatestActiveTransaction(
    userId: number,
    friendId: number
  ): Promise<TransactionRecord | undefined> {
    const row = await this.db
      .prepare(
        `SELECT *
         FROM transactions
         WHERE ((from_user_id = ? AND to_user_id = ?)
             OR (from_user_id = ? AND to_user_id = ?))
           AND is_cancelled = 0
         ORDER BY id DESC
         LIMIT 1`
      )
      .bind(userId, friendId, friendId, userId)
      .first<TransactionRecord>();

    return row ?? undefined;
  }

  async cancelTransaction(
    txId: number,
    userId: number,
    friendId: number
  ): Promise<TransactionRecord | undefined> {
    const info = await this.db
      .prepare(
        `UPDATE transactions
         SET is_cancelled = 1
         WHERE id = ?
           AND is_cancelled = 0
           AND ((from_user_id = ? AND to_user_id = ?)
             OR (from_user_id = ? AND to_user_id = ?))`
      )
      .bind(txId, userId, friendId, friendId, userId)
      .run();

    if ((info.meta.changes ?? 0) === 0) {
      return undefined;
    }

    const row = await this.db
      .prepare('SELECT * FROM transactions WHERE id = ?')
      .bind(txId)
      .first<TransactionRecord>();

    return row ?? undefined;
  }

  async getUserState(userId: number): Promise<PendingFlow> {
    const row = await this.db
      .prepare('SELECT state_json FROM user_state WHERE user_id = ?')
      .bind(userId)
      .first<{ state_json: string }>();

    if (!row) return null;
    try {
      return JSON.parse(row.state_json) as PendingFlow;
    } catch {
      return null;
    }
  }

  async setUserState(userId: number, state: PendingFlow): Promise<void> {
    if (state === null) {
      await this.db.prepare('DELETE FROM user_state WHERE user_id = ?').bind(userId).run();
      return;
    }

    await this.db
      .prepare(
        `INSERT INTO user_state (user_id, state_json, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(user_id) DO UPDATE SET
           state_json = excluded.state_json,
           updated_at = excluded.updated_at`
      )
      .bind(userId, JSON.stringify(state))
      .run();
  }

  async getFriendBalanceSummary(userId: number): Promise<SummaryBalanceItem[]> {
    const { results } = await this.db
      .prepare(
        `SELECT
           f.friend_id AS friend_id,
           f.display_name AS friend_name,
           ROUND(
             COALESCE(
               SUM(
                 CASE
                   WHEN t.id IS NULL OR t.is_cancelled = 1 THEN 0
                   WHEN (t.from_user_id = f.user_id AND t.direction = 'BE_ENE')
                     OR (t.to_user_id = f.user_id AND t.direction = 'BE_ANTE')
                   THEN t.amount
                   ELSE -t.amount
                 END
               ),
               0
             ),
             2
           ) AS net_balance,
           COALESCE(
             (
               SELECT CASE WHEN lt.note != '' THEN lt.note ELSE lt.tag END
               FROM transactions lt
               WHERE lt.is_cancelled = 0
                 AND ((lt.from_user_id = f.user_id AND lt.to_user_id = f.friend_id)
                   OR (lt.from_user_id = f.friend_id AND lt.to_user_id = f.user_id))
               ORDER BY lt.id DESC
               LIMIT 1
             ),
             ''
           ) AS last_note,
           (
             SELECT lt.created_at
             FROM transactions lt
             WHERE lt.is_cancelled = 0
               AND ((lt.from_user_id = f.user_id AND lt.to_user_id = f.friend_id)
                 OR (lt.from_user_id = f.friend_id AND lt.to_user_id = f.user_id))
             ORDER BY lt.id DESC
             LIMIT 1
           ) AS last_created_at
         FROM friends f
         LEFT JOIN transactions t
           ON (t.from_user_id = f.user_id AND t.to_user_id = f.friend_id)
           OR (t.from_user_id = f.friend_id AND t.to_user_id = f.user_id)
         WHERE f.user_id = ?
         GROUP BY f.friend_id, f.display_name
         ORDER BY LOWER(f.display_name) ASC, f.friend_id ASC`
      )
      .bind(userId)
      .all<SummaryBalanceItem>();

    return results.map((row) => ({
      friend_id: Number(row.friend_id),
      friend_name: row.friend_name,
      net_balance: roundMoney(Number(row.net_balance)),
      last_note: row.last_note || '',
      last_created_at: row.last_created_at ?? null,
    }));
  }

  async getRecentEntriesForUser(userId: number, limit = 20): Promise<RecentEntryItem[]> {
    const { results } = await this.db
      .prepare(
        `SELECT
           t.id,
           f.friend_id AS friend_id,
           f.display_name AS friend_name,
           ROUND(
             CASE
               WHEN (t.from_user_id = f.user_id AND t.direction = 'BE_ENE')
                 OR (t.to_user_id = f.user_id AND t.direction = 'BE_ANTE')
               THEN t.amount
               ELSE -t.amount
             END,
             2
           ) AS signed_amount,
           t.tag,
           t.note,
           t.type,
           t.group_tx_id,
           t.created_at
         FROM transactions t
         INNER JOIN friends f
           ON f.user_id = ?
          AND ((t.from_user_id = f.user_id AND t.to_user_id = f.friend_id)
            OR (t.from_user_id = f.friend_id AND t.to_user_id = f.user_id))
         WHERE t.is_cancelled = 0
         ORDER BY t.id DESC
         LIMIT ?`
      )
      .bind(userId, limit)
      .all<RecentEntryItem>();

    return results.map((row) => ({
      ...row,
      friend_id: row.friend_id !== undefined ? Number(row.friend_id) : undefined,
      signed_amount: roundMoney(Number(row.signed_amount)),
    }));
  }

  async getFriendDetail(userId: number, friendId: number): Promise<FriendDetailResult | null> {
    const friend = await this.getFriend(userId, friendId);
    if (!friend) {
      return null;
    }

    const { results } = await this.db
      .prepare(
        `SELECT *
         FROM transactions
         WHERE is_cancelled = 0
           AND ((from_user_id = ? AND to_user_id = ?)
             OR (from_user_id = ? AND to_user_id = ?))
         ORDER BY id ASC`
      )
      .bind(userId, friendId, friendId, userId)
      .all<TransactionRecord>();

    let running = 0;
    const chronological: FriendLedgerEntry[] = results.map((tx) => {
      const isBeEne =
        (tx.from_user_id === userId && tx.direction === 'BE_ENE') ||
        (tx.to_user_id === userId && tx.direction === 'BE_ANTE');
      const signed = roundMoney(isBeEne ? tx.amount : -tx.amount);
      running = roundMoney(running + signed);

      return {
        id: tx.id,
        friend_id: friendId,
        friend_name: friend.display_name,
        signed_amount: signed,
        tag: tx.tag,
        note: tx.note,
        type: tx.type,
        group_tx_id: tx.group_tx_id ?? null,
        created_at: tx.created_at,
        running_balance: running,
        logged_by_self: tx.from_user_id === userId,
      };
    });

    return {
      friend_id: friend.friend_id,
      friend_name: friend.display_name,
      net_balance: running,
      entries: chronological.reverse(),
    };
  }

  private async getFriendNetBalanceSigned(userId: number, friendId: number): Promise<number> {
    const row = await this.db
      .prepare(
        `SELECT
           ROUND(
             COALESCE(
               SUM(
                 CASE
                   WHEN is_cancelled = 1 THEN 0
                   WHEN (from_user_id = ? AND direction = 'BE_ENE')
                     OR (to_user_id = ? AND direction = 'BE_ANTE')
                   THEN amount
                   ELSE -amount
                 END
               ),
               0
             ),
             2
           ) AS net_balance
         FROM transactions
         WHERE (from_user_id = ? AND to_user_id = ?)
            OR (from_user_id = ? AND to_user_id = ?)`
      )
      .bind(userId, userId, userId, friendId, friendId, userId)
      .first<{ net_balance: number }>();

    return roundMoney(Number(row?.net_balance ?? 0));
  }

  private async findEntryByClientRequestId(
    userId: number,
    clientRequestId: string
  ): Promise<{ entry: RecentEntryItem; friendId: number; friendName: string } | null> {
    const row = await this.db
      .prepare(
        `SELECT
           t.id,
           t.to_user_id AS friend_id,
           COALESCE(f.display_name, 'Friend') AS friend_name,
           ROUND(
             CASE
               WHEN (t.from_user_id = ? AND t.direction = 'BE_ENE')
                 OR (t.to_user_id = ? AND t.direction = 'BE_ANTE')
               THEN t.amount
               ELSE -t.amount
             END,
             2
           ) AS signed_amount,
           t.tag,
           t.note,
           t.type,
           t.group_tx_id,
           t.created_at
         FROM transactions t
         LEFT JOIN friends f
           ON f.user_id = ? AND f.friend_id = t.to_user_id
         WHERE t.from_user_id = ? AND t.client_request_id = ?
         LIMIT 1`
      )
      .bind(userId, userId, userId, userId, clientRequestId)
      .first<RecentEntryItem & { friend_id: number }>();

    if (!row) return null;
    return {
      friendId: Number(row.friend_id),
      friendName: row.friend_name,
      entry: {
        id: row.id,
        friend_id: Number(row.friend_id),
        friend_name: row.friend_name,
        signed_amount: roundMoney(Number(row.signed_amount)),
        tag: row.tag,
        note: row.note,
        type: row.type,
        group_tx_id: row.group_tx_id ?? null,
        created_at: row.created_at,
      },
    };
  }

  private async resolveOrCreateFriend(
    userId: number,
    friendName: string,
    friendId?: number
  ): Promise<{ friendId: number; displayName: string }> {
    if (friendId !== undefined && Number.isInteger(friendId) && friendId !== 0) {
      const byId = await this.getFriend(userId, friendId);
      if (byId) {
        return { friendId: byId.friend_id, displayName: byId.display_name };
      }
    }

    const existing = await this.db
      .prepare(
        `SELECT friend_id, display_name
         FROM friends
         WHERE user_id = ? AND LOWER(TRIM(display_name)) = LOWER(?)
         ORDER BY friend_id DESC
         LIMIT 1`
      )
      .bind(userId, friendName)
      .first<{ friend_id: number; display_name: string }>();

    if (existing) {
      return { friendId: Number(existing.friend_id), displayName: existing.display_name };
    }

    const minRow = await this.db
      .prepare('SELECT COALESCE(MIN(friend_id), 0) AS min_id FROM friends WHERE user_id = ?')
      .bind(userId)
      .first<{ min_id: number }>();

    const minId = Number(minRow?.min_id ?? 0);
    const nextFriendId = minId < 0 ? minId - 1 : -1;

    await this.db
      .prepare(
        `INSERT INTO friends (user_id, friend_id, display_name)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id, friend_id) DO NOTHING`
      )
      .bind(userId, nextFriendId, friendName)
      .run();

    return { friendId: nextFriendId, displayName: friendName };
  }

  private async insertIdempotentEntry(params: {
    userId: number;
    friendId: number;
    friendName: string;
    amount: number;
    direction: 'BE_ENE' | 'BE_ANTE';
    note: string;
    type: 'ENTRY' | 'SETTLEMENT';
    clientRequestId: string;
    groupTxId?: string;
    tag?: Tag;
  }): Promise<{ created: boolean; entry: RecentEntryItem; friendId: number; friendName: string }> {
    const existing = await this.findEntryByClientRequestId(params.userId, params.clientRequestId);
    if (existing) {
      return { created: false, ...existing };
    }

    try {
      const result = await this.db
        .prepare(
          `INSERT INTO transactions
             (from_user_id, to_user_id, amount, direction, tag, note, type, client_request_id, group_tx_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          params.userId,
          params.friendId,
          params.amount,
          params.direction,
          params.tag ?? 'Other',
          params.note,
          params.type,
          params.clientRequestId,
          params.groupTxId ?? null
        )
        .run();

      const inserted = await this.db
        .prepare('SELECT id, tag, note, type, group_tx_id, created_at FROM transactions WHERE id = ?')
        .bind(result.meta.last_row_id)
        .first<{
          id: number;
          tag: RecentEntryItem['tag'];
          note: string;
          type: RecentEntryItem['type'];
          group_tx_id: string | null;
          created_at: string;
        }>();

      return {
        created: true,
        friendId: params.friendId,
        friendName: params.friendName,
        entry: {
          id: inserted?.id ?? Number(result.meta.last_row_id),
          friend_id: params.friendId,
          friend_name: params.friendName,
          signed_amount: params.direction === 'BE_ENE' ? params.amount : -params.amount,
          tag: inserted?.tag ?? 'Other',
          note: inserted?.note ?? params.note,
          type: inserted?.type ?? params.type,
          group_tx_id: inserted?.group_tx_id ?? params.groupTxId ?? null,
          created_at:
            inserted?.created_at ?? new Date().toISOString().slice(0, 19).replace('T', ' '),
        },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/unique/i.test(message)) {
        const raced = await this.findEntryByClientRequestId(params.userId, params.clientRequestId);
        if (raced) {
          return { created: false, ...raced };
        }
      }
      throw err;
    }
  }

  async createMiniAppEntry(input: CreateMiniAppEntryInput): Promise<CreateMiniAppEntryResult> {
    const existing = await this.findEntryByClientRequestId(input.userId, input.clientRequestId);
    if (existing) {
      const netBalance = await this.getFriendNetBalanceSigned(input.userId, existing.friendId);
      return {
        created: false,
        entry: existing.entry,
        friend_id: existing.friendId,
        friend_name: existing.friendName,
        net_balance: netBalance,
      };
    }

    const { friendId, displayName } = await this.resolveOrCreateFriend(
      input.userId,
      input.friendName,
      input.friendId
    );
    const direction = input.signedAmount > 0 ? 'BE_ENE' : 'BE_ANTE';
    const amount = roundMoney(Math.abs(input.signedAmount));

    const inserted = await this.insertIdempotentEntry({
      userId: input.userId,
      friendId,
      friendName: displayName,
      amount,
      direction,
      note: input.note,
      type: 'ENTRY',
      clientRequestId: input.clientRequestId,
      tag: input.tag,
    });

    const netBalance = await this.getFriendNetBalanceSigned(input.userId, inserted.friendId);
    return {
      created: inserted.created,
      entry: inserted.entry,
      friend_id: inserted.friendId,
      friend_name: inserted.friendName,
      net_balance: netBalance,
    };
  }

  async createSplitBillEntries(input: CreateSplitBillInput): Promise<CreateSplitBillResult> {
    // Check if any row for this split client_request_id prefix already exists
    const { results: existingRows } = await this.db
      .prepare(
        `SELECT
           t.id,
           t.to_user_id AS friend_id,
           COALESCE(f.display_name, 'Friend') AS friend_name,
           ROUND(
             CASE
               WHEN (t.from_user_id = ? AND t.direction = 'BE_ENE')
                 OR (t.to_user_id = ? AND t.direction = 'BE_ANTE')
               THEN t.amount
               ELSE -t.amount
             END,
             2
           ) AS signed_amount,
           t.tag,
           t.note,
           t.type,
           t.group_tx_id,
           t.created_at
         FROM transactions t
         LEFT JOIN friends f
           ON f.user_id = ? AND f.friend_id = t.to_user_id
         WHERE t.from_user_id = ? AND t.client_request_id LIKE ?
         ORDER BY t.id ASC`
      )
      .bind(input.userId, input.userId, input.userId, input.userId, `${input.clientRequestId}:%`)
      .all<RecentEntryItem>();

    if (existingRows.length > 0) {
      return {
        created: false,
        group_tx_id: existingRows[0].group_tx_id || input.groupTxId,
        entries: existingRows.map((row) => ({
          ...row,
          friend_id: row.friend_id !== undefined ? Number(row.friend_id) : undefined,
          signed_amount: roundMoney(Number(row.signed_amount)),
        })),
      };
    }

    const entries: RecentEntryItem[] = [];
    let anyCreated = false;
    const note = input.note || 'Split bill';

    if (input.payer === 'self') {
      let idx = 0;
      for (const p of input.participants) {
        if (p.target !== 'friend') continue;
        const share = roundMoney(p.amount);
        if (share <= 0) continue;

        const name = (p.friend_name || '').trim() || 'Friend';
        const resolved = await this.resolveOrCreateFriend(input.userId, name, p.friend_id);
        const inserted = await this.insertIdempotentEntry({
          userId: input.userId,
          friendId: resolved.friendId,
          friendName: resolved.displayName,
          amount: share,
          direction: 'BE_ANTE', // They owe me -> negative in signed balance
          note,
          type: 'ENTRY',
          clientRequestId: `${input.clientRequestId}:${idx++}`,
          groupTxId: input.groupTxId,
        });
        if (inserted.created) anyCreated = true;
        entries.push(inserted.entry);
      }
    } else {
      const payerName = input.payer.friend_name.trim() || 'Friend';
      const resolvedPayer = await this.resolveOrCreateFriend(
        input.userId,
        payerName,
        input.payer.friend_id
      );

      let selfShare = 0;
      for (const p of input.participants) {
        if (p.target === 'self') {
          selfShare = roundMoney(selfShare + p.amount);
        }
      }

      if (selfShare > 0) {
        const inserted = await this.insertIdempotentEntry({
          userId: input.userId,
          friendId: resolvedPayer.friendId,
          friendName: resolvedPayer.displayName,
          amount: selfShare,
          direction: 'BE_ENE', // I owe payer -> positive in signed balance
          note,
          type: 'ENTRY',
          clientRequestId: `${input.clientRequestId}:0`,
          groupTxId: input.groupTxId,
        });
        if (inserted.created) anyCreated = true;
        entries.push(inserted.entry);
      }
    }

    return {
      created: anyCreated,
      group_tx_id: input.groupTxId,
      entries,
    };
  }

  async settleFriendBalance(input: SettleFriendInput): Promise<SettleFriendResult> {
    const existing = await this.findEntryByClientRequestId(input.userId, input.clientRequestId);
    if (existing) {
      const netBalance = await this.getFriendNetBalanceSigned(input.userId, existing.friendId);
      return {
        created: false,
        friend_id: existing.friendId,
        friend_name: existing.friendName,
        settled_amount: Math.abs(existing.entry.signed_amount),
        net_balance: netBalance,
        entry: existing.entry,
      };
    }

    const { friendId, displayName } = await this.resolveOrCreateFriend(
      input.userId,
      input.friendName,
      input.friendId
    );
    const currentNet = await this.getFriendNetBalanceSigned(input.userId, friendId);

    if (currentNet === 0) {
      throw new Error('Already settled');
    }

    const absNet = Math.abs(currentNet);
    const settleAmount =
      input.amount !== undefined ? roundMoney(input.amount) : absNet;

    if (!Number.isFinite(settleAmount) || settleAmount <= 0 || settleAmount > absNet + 0.001) {
      throw new Error(`Settle amount must be between 0.01 and ${absNet} ETB`);
    }

    const clampedAmount = Math.min(settleAmount, absNet);
    // currentNet > 0 (I owe them / Be Ene) -> log BE_ANTE (-amount) to reduce debt toward 0.
    // currentNet < 0 (They owe me / Be Ante) -> log BE_ENE (+amount) to reduce credit toward 0.
    const direction = currentNet > 0 ? 'BE_ANTE' : 'BE_ENE';

    const inserted = await this.insertIdempotentEntry({
      userId: input.userId,
      friendId,
      friendName: displayName,
      amount: clampedAmount,
      direction,
      note: input.note || 'Settlement',
      type: 'SETTLEMENT',
      clientRequestId: input.clientRequestId,
    });

    const netBalance = await this.getFriendNetBalanceSigned(input.userId, friendId);
    return {
      created: inserted.created,
      friend_id: friendId,
      friend_name: displayName,
      settled_amount: clampedAmount,
      net_balance: netBalance,
      entry: inserted.entry,
    };
  }

  async getPaymentDetails(userId: number): Promise<PaymentDetails | null> {
    return await this.db
      .prepare('SELECT method, account, account_name FROM payment_details WHERE user_id = ?')
      .bind(userId)
      .first<PaymentDetails>();
  }

  async savePaymentDetails(userId: number, details: PaymentDetails): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO payment_details (user_id, method, account, account_name)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           method = excluded.method,
           account = excluded.account,
           account_name = excluded.account_name,
           updated_at = datetime('now')`
      )
      .bind(userId, details.method, details.account, details.account_name)
      .run();
  }

  /** Returns the SQLite UTC timestamp ("YYYY-MM-DD HH:MM:SS") of the last nudge, if any. */
  async getLastReminderAt(userId: number, friendId: number): Promise<string | null> {
    const row = await this.db
      .prepare('SELECT last_sent_at FROM reminders WHERE user_id = ? AND friend_id = ?')
      .bind(userId, friendId)
      .first<{ last_sent_at: string }>();
    return row ? row.last_sent_at : null;
  }

  async markReminderSent(userId: number, friendId: number): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO reminders (user_id, friend_id) VALUES (?, ?)
         ON CONFLICT(user_id, friend_id) DO UPDATE SET last_sent_at = datetime('now')`
      )
      .bind(userId, friendId)
      .run();
  }
}
