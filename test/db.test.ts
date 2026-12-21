import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { D1LedgerDb } from '../src/db';
import { buildSettlementInput, computeNetBalance } from '../src/ledger';

/**
 * Minimal in-memory D1Database test shim backed by Node's built-in SQLite
 * so tests execute the real schema.sql and D1LedgerDb SQL statements.
 */
function createMockD1(schemaPath: string): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(schemaPath, 'utf8'));

  const makeStmt = (sql: string, bound: unknown[] = []): D1PreparedStatement => {
    const stmt: D1PreparedStatement = {
      bind(...values: unknown[]) {
        return makeStmt(sql, values);
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const row = sqlite.prepare(sql).get(...(bound as never[])) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) return (row[colName] as T) ?? null;
        return row as T;
      },
      async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const info = sqlite.prepare(sql).run(...(bound as never[]));
        return {
          results: [],
          success: true,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: 0,
            rows_written: Number(info.changes ?? 0),
            last_row_id: Number(info.lastInsertRowid ?? 0),
            changed_db: Number(info.changes ?? 0) > 0,
            changes: Number(info.changes ?? 0),
          },
        };
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const rows = sqlite.prepare(sql).all(...(bound as never[])) as T[];
        return {
          results: rows,
          success: true,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: rows.length,
            rows_written: 0,
            last_row_id: 0,
            changed_db: false,
            changes: 0,
          },
        };
      },
      async raw<T = unknown[]>(): Promise<T[]> {
        return sqlite.prepare(sql).all(...(bound as never[])) as T[];
      },
    };
    return stmt;
  };

  return {
    prepare(query: string) {
      return makeStmt(query);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      for (const s of statements) {
        results.push(await s.run<T>());
      }
      return results;
    },
    async exec(query: string): Promise<D1ExecResult> {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    withSession() {
      throw new Error('Not implemented in test shim');
    },
  } as unknown as D1Database;
}

describe('D1LedgerDb', () => {
  it('links friends, persists user_state, logs entries, cancels latest, and settles', async () => {
    const schemaPath = path.resolve(process.cwd(), 'schema.sql');
    const db = new D1LedgerDb(createMockD1(schemaPath));

    const first = await db.linkFriends({ id: 1, firstName: 'Abebe' }, { id: 2, firstName: 'Sara' });
    assert.equal(first.alreadyLinked, false);

    const second = await db.linkFriends({ id: 1, firstName: 'Abebe' }, { id: 2, firstName: 'Sara' });
    assert.equal(second.alreadyLinked, true);

    const friendsOf1 = await db.getFriends(1);
    const friendsOf2 = await db.getFriends(2);
    assert.equal(friendsOf1.length, 1);
    assert.equal(friendsOf1[0].display_name, 'Sara');
    assert.equal(friendsOf2[0].display_name, 'Abebe');

    // User state persistence across stateless requests
    assert.equal(await db.getUserState(1), null);
    await db.setUserState(1, {
      kind: 'quick_add',
      friendId: 2,
      friendName: 'Sara',
      direction: 'BE_ANTE',
    });
    assert.deepEqual(await db.getUserState(1), {
      kind: 'quick_add',
      friendId: 2,
      friendName: 'Sara',
      direction: 'BE_ANTE',
    });
    await db.setUserState(1, null);
    assert.equal(await db.getUserState(1), null);

    // Transactions & mirror balance
    const tx1 = await db.createTransaction({
      from_user_id: 1,
      to_user_id: 2,
      amount: 250,
      direction: 'BE_ANTE',
      tag: 'Cafe',
      note: 'macchiato',
      type: 'ENTRY',
    });
    assert.ok(tx1.id > 0);

    const tx2 = await db.createTransaction({
      from_user_id: 2,
      to_user_id: 1,
      amount: 100,
      direction: 'BE_ANTE',
      tag: 'Snack',
      note: 'kolo',
      type: 'ENTRY',
    });

    let between = await db.getTransactionsBetween(1, 2);
    assert.equal(between.length, 2);
    assert.equal(computeNetBalance(between, 1, 2), 150);
    assert.equal(computeNetBalance(between, 2, 1), -150);

    // Cancel latest active entry (tx2)
    const latest = await db.getLatestActiveTransaction(1, 2);
    assert.equal(latest?.id, tx2.id);
    const cancelled = await db.cancelTransaction(tx2.id, 1, 2);
    assert.equal(cancelled?.is_cancelled, 1);

    between = await db.getTransactionsBetween(1, 2);
    assert.equal(computeNetBalance(between, 1, 2), 250);

    // Settle remaining 250 ETB
    const settlement = buildSettlementInput(1, 2, computeNetBalance(between, 1, 2));
    assert.ok(settlement);
    await db.createTransaction(settlement);

    between = await db.getTransactionsBetween(1, 2);
    assert.equal(computeNetBalance(between, 1, 2), 0);
    assert.equal(computeNetBalance(between, 2, 1), 0);
    assert.equal(between.length, 3);
  });

  it('computes signed Mini App summary balances via D1 SUM (+ Be Ene, - Be Ante)', async () => {
    const schemaPath = path.resolve(process.cwd(), 'schema.sql');
    const db = new D1LedgerDb(createMockD1(schemaPath));

    await db.linkFriends({ id: 10, firstName: 'Yonas' }, { id: 20, firstName: 'Abebe' });
    await db.linkFriends({ id: 10, firstName: 'Yonas' }, { id: 30, firstName: 'Sara' });
    await db.linkFriends({ id: 10, firstName: 'Yonas' }, { id: 40, firstName: 'Dawit' });

    // User 10 logs BE_ANTE 250 with Abebe (Abebe owes Yonas -> -250 for Yonas, +250 for Abebe)
    await db.createTransaction({
      from_user_id: 10,
      to_user_id: 20,
      amount: 250,
      direction: 'BE_ANTE',
      tag: 'Cafe',
      note: 'coffee',
      type: 'ENTRY',
    });

    // Abebe logs BE_ANTE 100 with Yonas (Yonas owes Abebe -> +100 for Yonas) -> net for Yonas with Abebe = -150
    await db.createTransaction({
      from_user_id: 20,
      to_user_id: 10,
      amount: 100,
      direction: 'BE_ANTE',
      tag: 'Snack',
      note: 'snack',
      type: 'ENTRY',
    });

    // User 10 logs BE_ENE 300 with Sara (Yonas owes Sara -> +300 for Yonas)
    await db.createTransaction({
      from_user_id: 10,
      to_user_id: 30,
      amount: 300,
      direction: 'BE_ENE',
      tag: 'Ride',
      note: 'taxi',
      type: 'ENTRY',
    });

    // Cancelled transaction with Sara should be ignored
    const cancelledTx = await db.createTransaction({
      from_user_id: 10,
      to_user_id: 30,
      amount: 999,
      direction: 'BE_ENE',
      tag: 'Loan',
      note: 'mistake',
      type: 'ENTRY',
    });
    await db.cancelTransaction(cancelledTx.id, 10, 30);

    // Dawit has no transactions -> 0
    const summaryFor10 = await db.getFriendBalanceSummary(10);
    assert.deepEqual(
      summaryFor10.map((s) => ({
        friend_id: s.friend_id,
        friend_name: s.friend_name,
        net_balance: s.net_balance,
        last_note: s.last_note,
      })),
      [
        { friend_id: 20, friend_name: 'Abebe', net_balance: -150, last_note: 'snack' },
        { friend_id: 40, friend_name: 'Dawit', net_balance: 0, last_note: '' },
        { friend_id: 30, friend_name: 'Sara', net_balance: 300, last_note: 'taxi' },
      ]
    );

    const summaryFor20 = await db.getFriendBalanceSummary(20);
    assert.deepEqual(
      summaryFor20.map((s) => ({ friend_name: s.friend_name, net_balance: s.net_balance })),
      [{ friend_name: 'Yonas', net_balance: 150 }]
    );
  });

  it('supports idempotent Mini App entries and recent_entries query', async () => {
    const schemaPath = path.resolve(process.cwd(), 'schema.sql');
    const db = new D1LedgerDb(createMockD1(schemaPath));

    await db.linkFriends({ id: 50, firstName: 'Meron' }, { id: 60, firstName: 'Abebe' });

    // Create +200 (Be Ene) matching existing linked friend case-insensitively
    const res1 = await db.createMiniAppEntry({
      userId: 50,
      friendName: 'abebe',
      signedAmount: 200,
      note: 'buna',
      clientRequestId: 'req-1',
    });
    assert.equal(res1.created, true);
    assert.equal(res1.friend_name, 'Abebe');
    assert.equal(res1.net_balance, 200);
    assert.equal(res1.entry.signed_amount, 200);

    // Replay same clientRequestId -> no duplicate insert
    const replay1 = await db.createMiniAppEntry({
      userId: 50,
      friendName: 'abebe',
      signedAmount: 200,
      note: 'buna',
      clientRequestId: 'req-1',
    });
    assert.equal(replay1.created, false);
    assert.equal(replay1.entry.id, res1.entry.id);
    assert.equal(replay1.net_balance, 200);

    // Offset -75 (Be Ante) with Abebe -> net becomes 125
    const res2 = await db.createMiniAppEntry({
      userId: 50,
      friendName: 'Abebe',
      signedAmount: -75,
      note: 'repayment',
      clientRequestId: 'req-2',
    });
    assert.equal(res2.created, true);
    assert.equal(res2.net_balance, 125);
    assert.equal(res2.entry.signed_amount, -75);

    // New unlinked friend created cleanly with negative friend_id
    const res3 = await db.createMiniAppEntry({
      userId: 50,
      friendName: 'Selam',
      signedAmount: -400,
      note: 'ride',
      clientRequestId: 'req-3',
    });
    assert.equal(res3.created, true);
    assert.equal(res3.friend_name, 'Selam');
    assert.equal(res3.net_balance, -400);

    const recent = await db.getRecentEntriesForUser(50, 10);
    assert.equal(recent.length, 3);
    assert.equal(recent[0].friend_name, 'Selam');
    assert.equal(recent[0].signed_amount, -400);
    assert.equal(recent[1].friend_name, 'Abebe');
    assert.equal(recent[1].signed_amount, -75);
    assert.equal(recent[2].friend_name, 'Abebe');
    assert.equal(recent[2].signed_amount, 200);
  });

  it('creates idempotent Split Bill entries with group_tx_id and supports partial/full Settle Up', async () => {
    const schemaPath = path.resolve(process.cwd(), 'schema.sql');
    const db = new D1LedgerDb(createMockD1(schemaPath));

    await db.linkFriends({ id: 70, firstName: 'Hanna' }, { id: 71, firstName: 'Abebe' });
    await db.linkFriends({ id: 70, firstName: 'Hanna' }, { id: 72, firstName: 'Dawit' });

    const split = await db.createSplitBillEntries({
      userId: 70,
      totalAmount: 1800,
      note: 'Yod Abyssinia dinner',
      payer: 'self',
      participants: [
        { target: 'self', amount: 700 },
        { target: 'friend', friend_id: 71, friend_name: 'Abebe', amount: 600 },
        { target: 'friend', friend_id: 72, friend_name: 'Dawit', amount: 500 },
      ],
      groupTxId: 'grp-1',
      clientRequestId: 'split-req-1',
    });

    assert.equal(split.created, true);
    assert.equal(split.group_tx_id, 'grp-1');
    assert.equal(split.entries.length, 2);
    assert.equal(split.entries[0].signed_amount, -600);
    assert.equal(split.entries[1].signed_amount, -500);

    // Replay same split clientRequestId
    const splitReplay = await db.createSplitBillEntries({
      userId: 70,
      totalAmount: 1800,
      note: 'Yod Abyssinia dinner',
      payer: 'self',
      participants: [
        { target: 'self', amount: 700 },
        { target: 'friend', friend_id: 71, friend_name: 'Abebe', amount: 600 },
        { target: 'friend', friend_id: 72, friend_name: 'Dawit', amount: 500 },
      ],
      groupTxId: 'grp-1',
      clientRequestId: 'split-req-1',
    });
    assert.equal(splitReplay.created, false);
    assert.equal(splitReplay.entries.length, 2);

    // Partial settle with Abebe (200 of 600)
    const partial = await db.settleFriendBalance({
      userId: 70,
      friendId: 71,
      friendName: 'Abebe',
      amount: 200,
      note: 'Partial Telebirr',
      clientRequestId: 'settle-1',
    });
    assert.equal(partial.created, true);
    assert.equal(partial.settled_amount, 200);
    assert.equal(partial.net_balance, -400);

    // Full settle remaining 400
    const full = await db.settleFriendBalance({
      userId: 70,
      friendId: 71,
      friendName: 'Abebe',
      note: 'Final settlement',
      clientRequestId: 'settle-2',
    });
    assert.equal(full.created, true);
    assert.equal(full.settled_amount, 400);
    assert.equal(full.net_balance, 0);

    // Immutable history with chronological running balances
    const detail = await db.getFriendDetail(70, 71);
    assert.ok(detail);
    assert.equal(detail.net_balance, 0);
    assert.equal(detail.entries.length, 3);
    // Newest first
    assert.equal(detail.entries[0].running_balance, 0);
    assert.equal(detail.entries[0].type, 'SETTLEMENT');
    assert.equal(detail.entries[1].running_balance, -400);
    assert.equal(detail.entries[2].running_balance, -600);
  });
});
