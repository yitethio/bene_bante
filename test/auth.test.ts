import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { extractInitData, verifyTelegramInitData } from '../src/auth';
import { D1LedgerDb } from '../src/db';
import worker from '../src/index';
import { Env } from '../src/types';

function createSqliteBackedD1(): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(path.resolve(process.cwd(), 'schema.sql'), 'utf8'));

  const makeStmt = (sql: string, bound: unknown[] = []): D1PreparedStatement => ({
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
  });

  return {
    prepare(query: string) {
      return makeStmt(query);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const out: D1Result<T>[] = [];
      for (const s of statements) out.push(await s.run<T>());
      return out;
    },
    async exec(query: string): Promise<D1ExecResult> {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    withSession() {
      throw new Error('Not implemented');
    },
  } as unknown as D1Database;
}

async function signInitData(
  fields: Record<string, string>,
  botToken: string
): Promise<string> {
  const sorted = Object.entries(fields).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = sorted.map(([k, v]) => `${k}=${v}`).join('\n');

  const enc = new TextEncoder();
  const webAppKey = await crypto.subtle.importKey(
    'raw',
    enc.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const secretBytes = await crypto.subtle.sign('HMAC', webAppKey, enc.encode(botToken));
  const secretKey = await crypto.subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', secretKey, enc.encode(dataCheckString));
  const hash = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const params = new URLSearchParams({ ...fields, hash });
  return params.toString();
}

describe('Telegram Mini App initData auth & /api/summary', () => {
  const botToken = '123456:TEST_BOT_TOKEN';

  it('extracts initData from X-Telegram-Init-Data or Authorization: tma', () => {
    const h1 = new Headers({ 'X-Telegram-Init-Data': 'auth_date=100&hash=abc' });
    assert.equal(extractInitData(h1), 'auth_date=100&hash=abc');

    const h2 = new Headers({ Authorization: 'tma auth_date=200&hash=def' });
    assert.equal(extractInitData(h2), 'auth_date=200&hash=def');

    const h3 = new Headers({ Authorization: 'Bearer something' });
    assert.equal(extractInitData(h3), null);
  });

  it('verifies valid initData and rejects tampered or expired initData', async () => {
    const now = 1_700_000_000;
    const valid = await signInitData(
      {
        auth_date: String(now - 60),
        query_id: 'AAHdF6IQAAAAAN0XohDhrOrc',
        user: JSON.stringify({ id: 987654321, first_name: 'Abebe' }),
      },
      botToken
    );

    const ok = await verifyTelegramInitData(valid, botToken, now);
    assert.deepEqual(ok, { userId: 987654321, firstName: 'Abebe' });

    // Tampered hash
    const tampered = valid.replace(/hash=[0-9a-f]{4}/, 'hash=0000');
    assert.equal(await verifyTelegramInitData(tampered, botToken, now), null);

    // Wrong bot token
    assert.equal(await verifyTelegramInitData(valid, '999999:WRONG', now), null);

    // Expired (> 86400s)
    const expired = await signInitData(
      {
        auth_date: String(now - 86401),
        user: JSON.stringify({ id: 987654321, first_name: 'Abebe' }),
      },
      botToken
    );
    assert.equal(await verifyTelegramInitData(expired, botToken, now), null);
  });

  it('returns 401 JSON without querying D1 on missing/invalid initData and 200 JSON when valid', async () => {
    let dbQueried = false;
    const unusedDb = {
      prepare() {
        dbQueried = true;
        throw new Error('DB should not be queried for unauthorized requests');
      },
    } as unknown as D1Database;

    const ctx = {} as ExecutionContext;

    // Missing header -> 401, DB untouched
    const resMissing = await worker.fetch(
      new Request('https://example.com/api/summary', { method: 'GET' }),
      { BOT_TOKEN: botToken, DB: unusedDb } as Env,
      ctx
    );
    assert.equal(resMissing.status, 401);
    assert.equal(resMissing.headers.get('Content-Type'), 'application/json');
    assert.deepEqual(await resMissing.json(), { error: 'Unauthorized' });
    assert.equal(dbQueried, false);

    // Invalid signature -> 401, DB untouched
    const resInvalid = await worker.fetch(
      new Request('https://example.com/api/summary', {
        method: 'GET',
        headers: { 'X-Telegram-Init-Data': 'auth_date=1700000000&user=%7B%22id%22%3A1%7D&hash=deadbeef' },
      }),
      { BOT_TOKEN: botToken, DB: unusedDb } as Env,
      ctx
    );
    assert.equal(resInvalid.status, 401);
    assert.deepEqual(await resInvalid.json(), { error: 'Unauthorized' });
    assert.equal(dbQueried, false);

    // Mini App UI served at GET / and GET /app
    for (const uiPath of ['/', '/app']) {
      const resUi = await worker.fetch(
        new Request(`https://example.com${uiPath}`, { method: 'GET' }),
        { BOT_TOKEN: botToken, DB: unusedDb } as Env,
        ctx
      );
      assert.equal(resUi.status, 200);
      assert.equal(resUi.headers.get('Content-Type'), 'text/html; charset=utf-8');
      const html = await resUi.text();
      assert.match(html, /telegram-web-app\.js/);
      assert.match(html, /\/api\/summary/);
      assert.match(html, /\/api\/entries/);

      const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
      assert.ok(scriptMatch, 'Expected inline <script> block in Mini App HTML');
      // Verify inline JS parses without any SyntaxError (e.g. unescaped template regexes)
      new Function(scriptMatch[1]);

      // Verify every static getElementById reference exists in the HTML
      const idMatches = [...scriptMatch[1].matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)];
      assert.ok(idMatches.length > 0);
      for (const [, id] of idMatches) {
        assert.ok(html.includes(`id="${id}"`), `Missing HTML element for id="${id}"`);
      }
    }

    // POST /api/entries rejects unauthorized without querying DB
    const resPostUnauth = await worker.fetch(
      new Request('https://example.com/api/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friend_name: 'Abebe', signed_amount: 100, client_request_id: 'c1' }),
      }),
      { BOT_TOKEN: botToken, DB: unusedDb } as Env,
      ctx
    );
    assert.equal(resPostUnauth.status, 401);
    assert.equal(dbQueried, false);

    // Valid initData -> 200 JSON on GET /api/summary and idempotent POST /api/entries
    const fresh = await signInitData(
      {
        auth_date: String(Math.floor(Date.now() / 1000)),
        user: JSON.stringify({ id: 424242, first_name: 'Sara' }),
      },
      botToken
    );

    const realD1 = createSqliteBackedD1();

    // Validation errors -> 400
    const resZero = await worker.fetch(
      new Request('https://example.com/api/entries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': fresh,
        },
        body: JSON.stringify({ friend_name: 'Abebe', signed_amount: 0, client_request_id: 'z1' }),
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resZero.status, 400);

    // Create entry -> 201
    const resCreate = await worker.fetch(
      new Request('https://example.com/api/entries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': fresh,
        },
        body: JSON.stringify({
          friend_name: '  Abebe  ',
          signed_amount: 150,
          note: 'cafe',
          client_request_id: 'req-abc',
        }),
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resCreate.status, 201);
    const createdJson = (await resCreate.json()) as {
      ok: boolean;
      idempotent_replay: boolean;
      friend_name: string;
      net_balance: number;
    };
    assert.equal(createdJson.ok, true);
    assert.equal(createdJson.idempotent_replay, false);
    assert.equal(createdJson.friend_name, 'Abebe');
    assert.equal(createdJson.net_balance, 150);

    // Idempotent replay -> 200 without duplicate row
    const resReplay = await worker.fetch(
      new Request('https://example.com/api/entries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': fresh,
        },
        body: JSON.stringify({
          friend_name: 'Abebe',
          signed_amount: 150,
          note: 'cafe',
          client_request_id: 'req-abc',
        }),
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resReplay.status, 200);
    const replayJson = (await resReplay.json()) as {
      ok: boolean;
      idempotent_replay: boolean;
      net_balance: number;
    };
    assert.equal(replayJson.idempotent_replay, true);
    assert.equal(replayJson.net_balance, 150);

    // Summary reflects created entry once
    const resOk = await worker.fetch(
      new Request('https://example.com/api/summary', {
        method: 'GET',
        headers: { Authorization: `tma ${fresh}` },
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resOk.status, 200);
    assert.equal(resOk.headers.get('Content-Type'), 'application/json');
    const summaryJson = (await resOk.json()) as {
      user_id: number;
      net_ledger_balance: number;
      balances: Array<{ friend_id: number; friend_name: string; net_balance: number }>;
      recent_entries: Array<{ friend_name: string; signed_amount: number; note: string }>;
    };
    assert.equal(summaryJson.user_id, 424242);
    assert.equal(summaryJson.net_ledger_balance, 150);
    assert.equal(summaryJson.balances.length, 1);
    assert.equal(summaryJson.balances[0].friend_name, 'Abebe');
    assert.equal(summaryJson.balances[0].net_balance, 150);
    assert.equal(summaryJson.recent_entries.length, 1);
    assert.equal(summaryJson.recent_entries[0].signed_amount, 150);
    assert.equal(summaryJson.recent_entries[0].note, 'cafe');

    const abebeId = summaryJson.balances[0].friend_id;

    // POST /api/splits validates sum == total unless allow_remainder
    const resBadSplit = await worker.fetch(
      new Request('https://example.com/api/splits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': fresh,
        },
        body: JSON.stringify({
          total_amount: 1000,
          payer: 'self',
          participants: [
            { target: 'self', amount: 400 },
            { target: 'friend', friend_id: abebeId, friend_name: 'Abebe', amount: 400 },
          ],
          group_tx_id: 'grp-bad',
          client_request_id: 'split-bad',
        }),
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resBadSplit.status, 400);

    // POST /api/splits succeeds & replays idempotently
    const splitPayload = JSON.stringify({
      total_amount: 1000,
      note: 'Lunch',
      payer: 'self',
      participants: [
        { target: 'self', amount: 400 },
        { target: 'friend', friend_id: abebeId, friend_name: 'Abebe', amount: 600 },
      ],
      group_tx_id: 'grp-ok',
      client_request_id: 'split-ok',
    });

    const resSplit = await worker.fetch(
      new Request('https://example.com/api/splits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': fresh,
        },
        body: splitPayload,
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resSplit.status, 201);

    const resSplitReplay = await worker.fetch(
      new Request('https://example.com/api/splits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': fresh,
        },
        body: splitPayload,
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resSplitReplay.status, 200);
    assert.equal(((await resSplitReplay.json()) as { idempotent_replay: boolean }).idempotent_replay, true);

    // Friend detail now shows 150 - 600 = -450 net balance (Abebe owes Sara 450)
    const resDetail = await worker.fetch(
      new Request(`https://example.com/api/friends/${abebeId}`, {
        method: 'GET',
        headers: { 'X-Telegram-Init-Data': fresh },
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resDetail.status, 200);
    const detailJson = (await resDetail.json()) as {
      net_balance: number;
      entries: Array<{ running_balance: number }>;
    };
    assert.equal(detailJson.net_balance, -450);
    assert.equal(detailJson.entries.length, 2);

    // POST /api/settle settles full balance to 0 idempotently
    const settlePayload = JSON.stringify({
      friend_id: abebeId,
      friend_name: 'Abebe',
      note: 'Telebirr',
      client_request_id: 'settle-ok',
    });
    const resSettle = await worker.fetch(
      new Request('https://example.com/api/settle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Telegram-Init-Data': fresh,
        },
        body: settlePayload,
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resSettle.status, 201);
    const settleJson = (await resSettle.json()) as { settled_amount: number; net_balance: number };
    assert.equal(settleJson.settled_amount, 450);
    assert.equal(settleJson.net_balance, 0);

    // startapp invite auto-links friend via GET /api/summary
    const inviteInit = await signInitData(
      {
        auth_date: String(Math.floor(Date.now() / 1000)),
        start_param: 'inv_777000',
        user: JSON.stringify({ id: 424242, first_name: 'Sara' }),
      },
      botToken
    );
    const resInvite = await worker.fetch(
      new Request('https://example.com/api/summary', {
        method: 'GET',
        headers: { 'X-Telegram-Init-Data': inviteInit },
      }),
      { BOT_TOKEN: botToken, DB: realD1 } as Env,
      ctx
    );
    assert.equal(resInvite.status, 200);
    const inviteSummary = (await resInvite.json()) as {
      invite_linked: { linked: boolean } | null;
      balances: Array<{ friend_id: number }>;
    };
    assert.equal(inviteSummary.invite_linked?.linked, true);
    assert.ok(inviteSummary.balances.some((b) => b.friend_id === 777000));
  });

  it('saves payment details and sends a rate-limited reminder only to a friend who owes money', async () => {
    const db = createSqliteBackedD1();
    const ctx = {} as ExecutionContext;
    const env = { BOT_TOKEN: botToken, DB: db } as Env;
    const init = await signInitData(
      {
        auth_date: String(Math.floor(Date.now() / 1000)),
        user: JSON.stringify({ id: 900, first_name: 'Sara' }),
      },
      botToken
    );
    const headers = { 'X-Telegram-Init-Data': init, 'Content-Type': 'application/json' };
    const call = (path: string, method: string, body?: unknown) =>
      worker.fetch(
        new Request('https://example.com' + path, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        }),
        env,
        ctx
      );

    const d1 = new D1LedgerDb(db);
    await d1.linkFriends({ id: 900, firstName: 'Sara' }, { id: 901, firstName: 'Abebe' });

    // Friend owes nothing yet -> 400
    assert.equal((await call('/api/friends/901/remind', 'POST')).status, 400);

    // Abebe owes Sara 300 (negative signed_amount = they owe me)
    const entry = await call('/api/entries', 'POST', {
      friend_id: 901,
      friend_name: 'Abebe',
      signed_amount: -300,
      tag: 'Cafe',
      note: 'Lunch',
      client_request_id: 'r1',
    });
    assert.ok(entry.status === 201 || entry.status === 200, await entry.clone().text());

    // No payment details yet
    const noPay = await call('/api/friends/901/remind', 'POST');
    assert.equal(noPay.status, 400);
    assert.equal(((await noPay.json()) as { code?: string }).code, 'NO_PAYMENT_DETAILS');

    // Validation
    assert.equal((await call('/api/payment-details', 'PUT', { method: 'paypal', account: '0911' })).status, 400);
    assert.equal((await call('/api/payment-details', 'PUT', { method: 'cbe', account: 'abc' })).status, 400);

    const saved = await call('/api/payment-details', 'PUT', {
      method: 'cbe',
      account: '1000123456789',
      account_name: 'Sara T',
    });
    assert.equal(saved.status, 200);
    const got = (await (await call('/api/payment-details', 'GET')).json()) as {
      payment_details: { method: string; account: string };
    };
    assert.equal(got.payment_details.method, 'cbe');

    const sent: Array<{ url: string; body: { chat_id: number; text: string } }> = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      sent.push({ url: String(input), body: JSON.parse(String(init?.body)) });
      return new Response('{"ok":true}', { status: 200 });
    }) as typeof fetch;
    try {
      const ok = await call('/api/friends/901/remind', 'POST');
      assert.equal(ok.status, 200);
      assert.equal(sent.length, 1);
      assert.equal(sent[0].body.chat_id, 901);
      assert.match(sent[0].body.text, /Sara/);
      assert.match(sent[0].body.text, /300 ETB/);
      assert.match(sent[0].body.text, /CBE: 1000123456789/);

      // Second nudge within the cooldown is blocked and sends nothing
      const again = await call('/api/friends/901/remind', 'POST');
      assert.equal(again.status, 429);
      assert.equal(sent.length, 1);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
