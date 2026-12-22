import { webhookCallback } from 'grammy/web';
import { extractInitData, VerifiedInitData, verifyTelegramInitData } from './auth';
import { BotInfo, createBot } from './bot';
import { D1LedgerDb } from './db';
import { buildReminderMessage, parsePaymentDetails, REMINDER_COOLDOWN_MS } from './ledger';
import { renderMiniAppHtml } from './miniapp/index';
import { formatEntrySummary, formatEtb, KNOWN_TAGS, mirrorDirection } from './ledger';
import { Env, SplitParticipantInput, Tag } from './types';

// Cache botInfo per isolate so warm Worker invocations avoid calling getMe on every update.
let cachedBotInfo: BotInfo | undefined;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function roundMoney(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

async function authenticateRequest(
  request: Request,
  env: Env
): Promise<VerifiedInitData | null> {
  const rawInitData = extractInitData(request.headers);
  if (!rawInitData || !env.BOT_TOKEN) {
    return null;
  }
  return verifyTelegramInitData(rawInitData, env.BOT_TOKEN);
}

async function getCachedBotUsername(env: Env): Promise<string | undefined> {
  if (cachedBotInfo?.username) {
    return cachedBotInfo.username;
  }
  if (!env.BOT_TOKEN || !env.BOT_TOKEN.includes(':')) {
    return undefined;
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/getMe`);
    if (!res.ok) return undefined;
    const data = (await res.json()) as { ok?: boolean; result?: BotInfo };
    if (data.ok && data.result) {
      cachedBotInfo = data.result;
      return data.result.username;
    }
  } catch {
    // Ignore transient network errors
  }
  return undefined;
}

async function resolveTelegramFirstName(botToken: string, userId: number): Promise<string> {
  if (!botToken || !botToken.includes(':')) {
    return 'Friend';
  }
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${botToken}/getChat?chat_id=${encodeURIComponent(String(userId))}`
    );
    if (!res.ok) return 'Friend';
    const data = (await res.json()) as {
      ok?: boolean;
      result?: { first_name?: string; username?: string };
    };
    if (data.ok && data.result) {
      return data.result.first_name?.trim() || data.result.username || 'Friend';
    }
  } catch {
    // Fallback if getChat fails
  }
  return 'Friend';
}

function parseInviterIdFromStartParam(startParam: string | undefined): number | null {
  if (!startParam) return null;
  const trimmed = startParam.trim();
  const match = /^(?:inv_)?(\d+)$/.exec(trimmed);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function tryAcceptInvite(
  db: D1LedgerDb,
  env: Env,
  auth: VerifiedInitData,
  rawStartParam?: string
): Promise<{ linked: boolean; alreadyLinked?: boolean; inviter_name?: string }> {
  const startParam = auth.startParam || rawStartParam;
  const inviterId = parseInviterIdFromStartParam(startParam);
  if (!inviterId || inviterId === auth.userId) {
    return { linked: false };
  }

  const inviterName = await resolveTelegramFirstName(env.BOT_TOKEN, inviterId);
  const currentName = auth.firstName || auth.username || 'Friend';
  const { alreadyLinked } = await db.linkFriends(
    { id: inviterId, firstName: inviterName },
    { id: auth.userId, firstName: currentName }
  );

  return { linked: true, alreadyLinked, inviter_name: inviterName };
}

async function handleSummaryRequest(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }

  const auth = await authenticateRequest(request, env);
  if (!auth) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const db = new D1LedgerDb(env.DB);
  const startParamQuery = url.searchParams.get('startapp')?.trim() || undefined;
  const inviteStatus = await tryAcceptInvite(db, env, auth, startParamQuery);

  const [balances, recentEntries, botUsername] = await Promise.all([
    db.getFriendBalanceSummary(auth.userId),
    db.getRecentEntriesForUser(auth.userId, 20),
    getCachedBotUsername(env),
  ]);

  let youOweTotal = 0;
  let owedToYouTotal = 0;
  for (const b of balances) {
    if (b.net_balance > 0) {
      youOweTotal = roundMoney(youOweTotal + b.net_balance);
    } else if (b.net_balance < 0) {
      owedToYouTotal = roundMoney(owedToYouTotal + Math.abs(b.net_balance));
    }
  }
  const netLedgerBalance = roundMoney(youOweTotal - owedToYouTotal);

  return jsonResponse({
    user_id: auth.userId,
    bot_username: botUsername ?? null,
    net_ledger_balance: netLedgerBalance,
    you_owe_total: youOweTotal,
    owed_to_you_total: owedToYouTotal,
    invite_linked: inviteStatus.linked ? inviteStatus : null,
    balances,
    recent_entries: recentEntries,
  });
}

async function handleCreateEntryRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }

  const auth = await authenticateRequest(request, env);
  if (!auth) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  if (!body || typeof body !== 'object') {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }

  const payload = body as Record<string, unknown>;
  const friendId =
    typeof payload.friend_id === 'number' && Number.isInteger(payload.friend_id)
      ? payload.friend_id
      : undefined;
  const friendName = typeof payload.friend_name === 'string' ? payload.friend_name.trim() : '';
  const signedAmount = payload.signed_amount;
  const note = typeof payload.note === 'string' ? payload.note.trim() : '';
  const clientRequestId =
    typeof payload.client_request_id === 'string' ? payload.client_request_id.trim() : '';
  const tag: Tag | undefined = KNOWN_TAGS.find((t) => t === payload.tag);

  if (!friendName) {
    return jsonResponse({ error: 'friend_name is required' }, 400);
  }
  if (
    typeof signedAmount !== 'number' ||
    !Number.isFinite(signedAmount) ||
    signedAmount === 0 ||
    roundMoney(Math.abs(signedAmount)) <= 0
  ) {
    return jsonResponse({ error: 'signed_amount must be a non-zero finite number' }, 400);
  }
  if (!clientRequestId) {
    return jsonResponse({ error: 'client_request_id is required' }, 400);
  }

  const db = new D1LedgerDb(env.DB);
  const result = await db.createMiniAppEntry({
    userId: auth.userId,
    friendId,
    friendName,
    signedAmount,
    note,
    tag,
    clientRequestId,
  });

  return jsonResponse(
    {
      ok: true,
      idempotent_replay: !result.created,
      friend_id: result.friend_id,
      friend_name: result.friend_name,
      net_balance: result.net_balance,
      entry: result.entry,
    },
    result.created ? 201 : 200
  );
}

async function handleCreateSplitRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }

  const auth = await authenticateRequest(request, env);
  if (!auth) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  if (!body || typeof body !== 'object') {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }

  const payload = body as Record<string, unknown>;
  const totalAmount = payload.total_amount;
  const note = typeof payload.note === 'string' ? payload.note.trim() : '';
  const allowRemainder = payload.allow_remainder === true;
  const groupTxId = typeof payload.group_tx_id === 'string' ? payload.group_tx_id.trim() : '';
  const clientRequestId =
    typeof payload.client_request_id === 'string' ? payload.client_request_id.trim() : '';

  if (
    typeof totalAmount !== 'number' ||
    !Number.isFinite(totalAmount) ||
    roundMoney(totalAmount) <= 0
  ) {
    return jsonResponse({ error: 'total_amount must be greater than 0' }, 400);
  }
  if (!groupTxId || !clientRequestId) {
    return jsonResponse({ error: 'group_tx_id and client_request_id are required' }, 400);
  }

  const rawPayer = payload.payer;
  let payer: 'self' | { friend_id?: number; friend_name: string };
  if (rawPayer === 'self') {
    payer = 'self';
  } else if (rawPayer && typeof rawPayer === 'object') {
    const pObj = rawPayer as Record<string, unknown>;
    const pName = typeof pObj.friend_name === 'string' ? pObj.friend_name.trim() : '';
    const pId =
      typeof pObj.friend_id === 'number' && Number.isInteger(pObj.friend_id)
        ? pObj.friend_id
        : undefined;
    if (!pName) {
      return jsonResponse({ error: 'payer.friend_name is required when payer is not self' }, 400);
    }
    payer = { friend_id: pId, friend_name: pName };
  } else {
    return jsonResponse({ error: 'Invalid payer' }, 400);
  }

  if (!Array.isArray(payload.participants) || payload.participants.length === 0) {
    return jsonResponse({ error: 'participants must be a non-empty array' }, 400);
  }

  const participants: SplitParticipantInput[] = [];
  let assignedSum = 0;

  for (const item of payload.participants) {
    if (!item || typeof item !== 'object') {
      return jsonResponse({ error: 'Invalid participant item' }, 400);
    }
    const row = item as Record<string, unknown>;
    const target = row.target === 'self' ? 'self' : row.target === 'friend' ? 'friend' : null;
    const amount = row.amount;
    if (!target || typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
      return jsonResponse({ error: 'Each participant needs target and non-negative amount' }, 400);
    }
    const rounded = roundMoney(amount);
    assignedSum = roundMoney(assignedSum + rounded);

    if (target === 'friend') {
      const friendName = typeof row.friend_name === 'string' ? row.friend_name.trim() : '';
      const friendId =
        typeof row.friend_id === 'number' && Number.isInteger(row.friend_id)
          ? row.friend_id
          : undefined;
      if (!friendName) {
        return jsonResponse({ error: 'friend_name is required for friend participants' }, 400);
      }
      participants.push({ target: 'friend', friend_id: friendId, friend_name: friendName, amount: rounded });
    } else {
      participants.push({ target: 'self', amount: rounded });
    }
  }

  const roundedTotal = roundMoney(totalAmount);
  if (assignedSum <= 0 || assignedSum > roundedTotal + 0.01) {
    return jsonResponse(
      { error: `Assigned sum (${assignedSum}) exceeds total (${roundedTotal})` },
      400
    );
  }
  if (!allowRemainder && Math.abs(assignedSum - roundedTotal) > 0.01) {
    return jsonResponse(
      { error: `Assigned sum (${assignedSum}) must equal total (${roundedTotal})` },
      400
    );
  }

  const hasAffectingShare =
    payer === 'self'
      ? participants.some((p) => p.target === 'friend' && p.amount > 0)
      : participants.some((p) => p.target === 'self' && p.amount > 0);

  if (!hasAffectingShare) {
    return jsonResponse(
      { error: 'Split must involve at least one balance change with a friend' },
      400
    );
  }

  const db = new D1LedgerDb(env.DB);
  const result = await db.createSplitBillEntries({
    userId: auth.userId,
    totalAmount: roundedTotal,
    note,
    payer,
    participants,
    groupTxId,
    clientRequestId,
  });

  return jsonResponse(
    {
      ok: true,
      idempotent_replay: !result.created,
      group_tx_id: result.group_tx_id,
      entries: result.entries,
    },
    result.created ? 201 : 200
  );
}

async function handleFriendDetailRequest(
  request: Request,
  env: Env,
  friendId: number
): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }

  const auth = await authenticateRequest(request, env);
  if (!auth) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const db = new D1LedgerDb(env.DB);
  const detail = await db.getFriendDetail(auth.userId, friendId);
  if (!detail) {
    return jsonResponse({ error: 'Friend not found' }, 404);
  }

  return jsonResponse(detail);
}

async function handleSettleRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }

  const auth = await authenticateRequest(request, env);
  if (!auth) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  if (!body || typeof body !== 'object') {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }

  const payload = body as Record<string, unknown>;
  const friendId =
    typeof payload.friend_id === 'number' && Number.isInteger(payload.friend_id)
      ? payload.friend_id
      : undefined;
  const friendName = typeof payload.friend_name === 'string' ? payload.friend_name.trim() : '';
  const note = typeof payload.note === 'string' ? payload.note.trim() : '';
  const clientRequestId =
    typeof payload.client_request_id === 'string' ? payload.client_request_id.trim() : '';
  const amount =
    payload.amount === undefined
      ? undefined
      : typeof payload.amount === 'number'
      ? payload.amount
      : Number.NaN;

  if (!friendName && friendId === undefined) {
    return jsonResponse({ error: 'friend_id or friend_name is required' }, 400);
  }
  if (!clientRequestId) {
    return jsonResponse({ error: 'client_request_id is required' }, 400);
  }
  if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) {
    return jsonResponse({ error: 'amount must be greater than 0' }, 400);
  }

  const db = new D1LedgerDb(env.DB);
  try {
    const result = await db.settleFriendBalance({
      userId: auth.userId,
      friendId,
      friendName: friendName || 'Friend',
      amount,
      note: note || 'Settlement',
      clientRequestId,
    });

    return jsonResponse(
      {
        ok: true,
        idempotent_replay: !result.created,
        friend_id: result.friend_id,
        friend_name: result.friend_name,
        settled_amount: result.settled_amount,
        net_balance: result.net_balance,
        entry: result.entry,
      },
      result.created ? 201 : 200
    );
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unable to settle' }, 400);
  }
}

async function handleCancelEntryRequest(
  request: Request,
  env: Env,
  txId: number
): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }

  const auth = await authenticateRequest(request, env);
  if (!auth) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let friendId: number | undefined;
  try {
    const body = (await request.json()) as { friend_id?: unknown };
    if (typeof body?.friend_id === 'number' && Number.isInteger(body.friend_id)) {
      friendId = body.friend_id;
    }
  } catch {
    // handled below
  }
  if (friendId === undefined) {
    return jsonResponse({ error: 'friend_id is required' }, 400);
  }

  const db = new D1LedgerDb(env.DB);
  const cancelled = await db.cancelTransaction(txId, auth.userId, friendId);
  if (!cancelled) {
    return jsonResponse({ error: 'Entry not found or already removed' }, 404);
  }

  const detail = await db.getFriendDetail(auth.userId, friendId);

  // Best-effort heads-up to the friend, same as the bot's cancel flow.
  if (friendId > 0) {
    const desc =
      cancelled.type === 'SETTLEMENT'
        ? `Settled · ${formatEtb(cancelled.amount)}`
        : formatEntrySummary(
            mirrorDirection(cancelled, friendId),
            cancelled.amount,
            cancelled.tag,
            cancelled.note
          );
    try {
      await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: friendId,
          text: `⚠️ ${auth.firstName ?? 'Your friend'} removed an entry: ${desc}`,
        }),
      });
    } catch (err) {
      console.warn('Failed to notify friend of removed entry:', err instanceof Error ? err.message : err);
    }
  }

  return jsonResponse({
    ok: true,
    friend_id: friendId,
    net_balance: detail?.net_balance ?? 0,
  });
}

async function handleAcceptInviteRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }

  const auth = await authenticateRequest(request, env);
  if (!auth) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let startParam: string | undefined;
  try {
    const body = (await request.json()) as { start_param?: unknown };
    if (typeof body?.start_param === 'string') {
      startParam = body.start_param.trim();
    }
  } catch {
    // Allow empty body if start_param came via verified initData
  }

  const db = new D1LedgerDb(env.DB);
  const result = await tryAcceptInvite(db, env, auth, startParam);
  return jsonResponse({ ok: true, ...result });
}

async function handlePaymentDetailsRequest(request: Request, env: Env): Promise<Response> {
  const auth = await authenticateRequest(request, env);
  if (!auth) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const db = new D1LedgerDb(env.DB);
  if (request.method === 'GET') {
    return jsonResponse({ payment_details: await db.getPaymentDetails(auth.userId) });
  }
  if (request.method !== 'PUT') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }
  const parsed = parsePaymentDetails(body);
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, 400);
  }
  await db.savePaymentDetails(auth.userId, parsed.value);
  return jsonResponse({ ok: true, payment_details: parsed.value });
}

async function handleRemindRequest(request: Request, env: Env, friendId: number): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }
  const auth = await authenticateRequest(request, env);
  if (!auth) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const db = new D1LedgerDb(env.DB);
  const detail = await db.getFriendDetail(auth.userId, friendId);
  if (!detail) {
    return jsonResponse({ error: 'Friend not found' }, 404);
  }
  // net_balance < 0 means the friend owes the user.
  if (detail.net_balance >= 0) {
    return jsonResponse({ error: `${detail.friend_name} does not owe you anything right now` }, 400);
  }

  const payment = await db.getPaymentDetails(auth.userId);
  if (!payment) {
    return jsonResponse({ error: 'Add your payment details first', code: 'NO_PAYMENT_DETAILS' }, 400);
  }

  const last = await db.getLastReminderAt(auth.userId, friendId);
  if (last) {
    const lastMs = Date.parse(last.replace(' ', 'T') + 'Z');
    const waitMs = lastMs + REMINDER_COOLDOWN_MS - Date.now();
    if (Number.isFinite(lastMs) && waitMs > 0) {
      const mins = Math.ceil(waitMs / 60000);
      return jsonResponse(
        { error: `You already reminded ${detail.friend_name}. Try again in ${mins} min.`, code: 'COOLDOWN' },
        429
      );
    }
  }

  const text = buildReminderMessage({
    senderName: auth.firstName || 'Your friend',
    amount: Math.abs(detail.net_balance),
    method: payment.method,
    account: payment.account,
    accountName: payment.account_name,
  });

  let tgRes: Response;
  try {
    tgRes = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: friendId, text }),
    });
  } catch {
    return jsonResponse({ error: 'Could not reach Telegram. Try again.' }, 502);
  }
  if (!tgRes.ok) {
    return jsonResponse(
      {
        error: `Could not message ${detail.friend_name}. They may need to open the bot first.`,
        code: 'DELIVERY_FAILED',
      },
      502
    );
  }

  await db.markReminderSent(auth.userId, friendId);
  return jsonResponse({ ok: true, friend_name: detail.friend_name, amount: Math.abs(detail.net_balance) });
}

async function routeApiRequest(request: Request, env: Env, url: URL): Promise<Response> {
  if (url.pathname === '/api/summary') {
    return handleSummaryRequest(request, env, url);
  }

  if (url.pathname === '/api/entries') {
    return handleCreateEntryRequest(request, env);
  }

  if (url.pathname === '/api/splits') {
    return handleCreateSplitRequest(request, env);
  }

  if (url.pathname === '/api/settle') {
    return handleSettleRequest(request, env);
  }

  if (url.pathname === '/api/invites/accept') {
    return handleAcceptInviteRequest(request, env);
  }

  const cancelMatch = /^\/api\/entries\/(\d+)\/cancel$/.exec(url.pathname);
  if (cancelMatch) {
    return handleCancelEntryRequest(request, env, Number(cancelMatch[1]));
  }

  if (url.pathname === '/api/payment-details') {
    return handlePaymentDetailsRequest(request, env);
  }

  const remindMatch = /^\/api\/friends\/(-?\d+)\/remind$/.exec(url.pathname);
  if (remindMatch) {
    return handleRemindRequest(request, env, Number(remindMatch[1]));
  }

  const friendMatch = /^\/api\/friends\/(-?\d+)$/.exec(url.pathname);
  if (friendMatch) {
    return handleFriendDetailRequest(request, env, Number(friendMatch[1]));
  }

  return jsonResponse({ error: 'Not Found' }, 404);
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      try {
        return await routeApiRequest(request, env, url);
      } catch (err) {
        // Return JSON (not Cloudflare's HTML error page) so the Mini App can show
        // what failed, e.g. a missing D1 table or column after a skipped migration.
        console.error('API error', url.pathname, err);
        return jsonResponse(
          {
            error: 'Server error',
            detail: err instanceof Error ? err.message : String(err),
          },
          500
        );
      }
    }

    if (request.method === 'GET' && (url.pathname === '/app' || url.pathname === '/')) {
      return htmlResponse(renderMiniAppHtml(), 200);
    }

    if (request.method !== 'POST') {
      return new Response('Be Ene / Be Ante bot is running.', {
        status: 200,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    }

    if (!env.BOT_TOKEN) {
      return new Response('BOT_TOKEN secret is not configured.', { status: 500 });
    }

    const db = new D1LedgerDb(env.DB);
    const bot = createBot(env.BOT_TOKEN, db, cachedBotInfo);

    const handleUpdate = webhookCallback(bot, 'cloudflare-mod');
    const response = await handleUpdate(
      request as unknown as Parameters<typeof handleUpdate>[0]
    );

    if (!cachedBotInfo && bot.isInited()) {
      cachedBotInfo = bot.botInfo;
    }

    return response as unknown as Response;
  },
};
