import https from 'node:https';
import { Bot, Context, InlineKeyboard, session, SessionFlavor } from 'grammy';
import { LedgerDatabase } from './db';
import {
  buildSettlementInput,
  calculateSplitShare,
  computeAllFriendBalances,
  computeNetBalance,
  formatDirectionAmharic,
  formatEntrySummary,
  formatEtb,
  formatMirroredHistoryLine,
  formatNetBalanceLine,
  formatNetBalanceShort,
  formatTallyMessage,
  mirrorDirection,
  parseAmountTagNote,
  toMirroredTransaction,
} from './ledger';
import { Direction, Tag } from './types';

interface QuickAddSession {
  kind: 'quick_add';
  friendId: number;
  friendName: string;
  direction: Direction;
}

interface SplitAmountSession {
  kind: 'split_amount';
}

interface SplitSelectSession {
  kind: 'split_select';
  totalAmount: number;
  tag: Tag;
  note: string;
  selectedFriendIds: number[];
  includeSelf: boolean;
}

export type PendingFlow = QuickAddSession | SplitAmountSession | SplitSelectSession | null;

export interface SessionData {
  pending: PendingFlow;
}

export type BotContext = Context & SessionFlavor<SessionData>;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getUserFirstName(ctx: BotContext): string {
  return ctx.from?.first_name?.trim() || ctx.from?.username || 'Friend';
}

function buildInviteLink(botUsername: string | undefined, userId: number): string {
  const username = botUsername || 'your_bot';
  return `https://t.me/${username}?start=${userId}`;
}

async function safeNotify(
  bot: Bot<BotContext>,
  targetUserId: number,
  text: string,
  extra?: Parameters<Bot<BotContext>['api']['sendMessage']>[2]
): Promise<void> {
  try {
    await bot.api.sendMessage(targetUserId, text, extra);
  } catch (err) {
    console.warn(`Failed to notify user ${targetUserId}:`, err instanceof Error ? err.message : err);
  }
}

async function resolveInviterFirstName(bot: Bot<BotContext>, inviterId: number): Promise<string> {
  try {
    const chat = await bot.api.getChat(inviterId);
    if ('first_name' in chat && chat.first_name) {
      return chat.first_name.trim();
    }
    if ('username' in chat && chat.username) {
      return chat.username;
    }
  } catch {
    // Fallback if inviter chat cannot be fetched
  }
  return 'Friend';
}

export function createBot(token: string, db: LedgerDatabase): Bot<BotContext> {
  // Force IPv4 to avoid ETIMEDOUT on networks where api.telegram.org IPv6 is unreachable.
  const ipv4Agent = new https.Agent({ keepAlive: true, family: 4 } as https.AgentOptions);
  const bot = new Bot<BotContext>(token, {
    client: {
      baseFetchConfig: {
        agent: ipv4Agent,
      },
    },
  });

  bot.use(
    session({
      initial: (): SessionData => ({ pending: null }),
    })
  );

  // Keep friend display names up to date whenever a user interacts with the bot.
  bot.use(async (ctx, next) => {
    if (ctx.from) {
      db.updateDisplayName(ctx.from.id, getUserFirstName(ctx));
    }
    await next();
  });

  bot.catch((err) => {
    console.error('Bot error while handling update:', err.error);
  });

  // --- Shared view renderers ---

  function renderBalancesView(userId: number): { text: string; keyboard: InlineKeyboard } {
    const friends = db.getFriends(userId);
    const transactions = db.getAllTransactionsForUser(userId);
    const balances = computeAllFriendBalances(friends, transactions, userId);

    const keyboard = new InlineKeyboard();

    if (balances.length === 0) {
      keyboard.text('🔗 My Invite Link', 'invite:link').text('❓ Help', 'help:show');
      return {
        text:
          '<b>📊 Balances</b>\n\n' +
          'You have no friends linked yet.\n' +
          'Tap <b>My Invite Link</b> or send /start to share your link with a friend.',
        keyboard,
      };
    }

    const lines = balances.map((b) => `• ${escapeHtml(formatNetBalanceLine(b.display_name, b.net_balance))}`);
    for (const b of balances) {
      keyboard
        .text(`📜 ${b.display_name}`, `hist:${b.friend_id}`)
        .text(`➕ ${b.display_name}`, `add:friend:${b.friend_id}`)
        .row();
    }
    keyboard.text('💸 Split Bill', 'split:start').text('🤝 Settle Up', 'settle:menu').row();
    keyboard.text('🔗 Invite Link', 'invite:link').text('🔄 Refresh', 'balances:refresh');

    return {
      text: `<b>📊 Balances</b>\n\n${lines.join('\n')}`,
      keyboard,
    };
  }

  function renderHistoryView(
    userId: number,
    friendId: number
  ): { text: string; keyboard: InlineKeyboard } | null {
    const friend = db.getFriend(userId, friendId);
    if (!friend) return null;

    const allBetween = db.getTransactionsBetween(userId, friendId);
    const recent10 = allBetween.slice(0, 10);
    const netBalance = computeNetBalance(allBetween, userId, friendId);
    const latestActive = db.getLatestActiveTransaction(userId, friendId);

    const mirrored = recent10.map((tx) => toMirroredTransaction(tx, userId));
    const ledgerLines =
      mirrored.length === 0
        ? ['No entries yet.']
        : mirrored.map((m) => `• ${escapeHtml(formatMirroredHistoryLine(m))}`);

    const keyboard = new InlineKeyboard();
    keyboard
      .text('➕ Quick Add', `add:friend:${friendId}`)
      .text('📋 Tally Message', `tally:${friendId}`)
      .row();

    if (latestActive) {
      const cancelLabel =
        latestActive.type === 'SETTLEMENT' ? '❌ Cancel Latest Settlement' : '❌ Cancel Latest Entry';
      keyboard.text(cancelLabel, `cancel_tx:${friendId}:${latestActive.id}`).row();
    }

    if (netBalance !== 0) {
      keyboard.text('🤝 Settle Up', `settle:pick:${friendId}`).row();
    }

    keyboard.text('📊 Balances', 'balances:refresh');

    const text =
      `<b>📜 Ledger with ${escapeHtml(friend.display_name)}</b>\n` +
      `Net: <b>${escapeHtml(formatNetBalanceShort(netBalance, friend.display_name))}</b>\n\n` +
      `<b>Last ${mirrored.length} transactions:</b>\n` +
      `${ledgerLines.join('\n')}`;

    return { text, keyboard };
  }

  function buildSplitSelectView(userId: number, state: SplitSelectSession): { text: string; keyboard: InlineKeyboard } {
    const friends = db.getFriends(userId);
    const selectedSet = new Set(state.selectedFriendIds);
    const splitCount = state.selectedFriendIds.length + (state.includeSelf ? 1 : 0);

    const keyboard = new InlineKeyboard();
    for (const f of friends) {
      const checked = selectedSet.has(f.friend_id) ? '✅' : '⬜';
      keyboard.text(`${checked} ${f.display_name}`, `split:toggle:${f.friend_id}`).row();
    }

    const selfMark = state.includeSelf ? '✅' : '⬜';
    keyboard.text(`${selfMark} Include me in split`, 'split:toggle_self').row();
    keyboard.text('✅ Done', 'split:done').text('❌ Cancel', 'flow:cancel');

    const details = [formatEtb(state.totalAmount), state.tag];
    if (state.note) details.push(state.note);

    let preview = 'Select friends to split with:';
    if (state.selectedFriendIds.length > 0 && splitCount > 0) {
      const share = calculateSplitShare(state.totalAmount, splitCount);
      preview = `Split among ${splitCount} ${splitCount === 1 ? 'person' : 'people'} → <b>${escapeHtml(formatEtb(share))}</b> per friend`;
    }

    const text =
      `<b>💸 Group Split</b>\n` +
      `Bill: <b>${escapeHtml(details.join(' · '))}</b>\n\n` +
      `${preview}`;

    return { text, keyboard };
  }

  function renderFriendPicker(userId: number, prefix: string, title: string): { text: string; keyboard: InlineKeyboard } | null {
    const friends = db.getFriends(userId);
    if (friends.length === 0) return null;

    const keyboard = new InlineKeyboard();
    for (const f of friends) {
      keyboard.text(f.display_name, `${prefix}:${f.friend_id}`).row();
    }
    keyboard.text('❌ Cancel', 'flow:cancel');

    return { text: title, keyboard };
  }

  async function executeSettle(ctx: BotContext, friendId: number): Promise<string | null> {
    if (!ctx.from) return null;
    const userId = ctx.from.id;
    const userName = getUserFirstName(ctx);
    const friend = db.getFriend(userId, friendId);
    if (!friend) {
      return 'Friend not found.';
    }

    const allBetween = db.getTransactionsBetween(userId, friendId);
    const netBalance = computeNetBalance(allBetween, userId, friendId);

    const settlementInput = buildSettlementInput(userId, friendId, netBalance);
    if (!settlementInput) {
      return `You and ${escapeHtml(friend.display_name)} are already settled (0 ETB).`;
    }

    db.createTransaction(settlementInput);
    const amountText = formatEtb(settlementInput.amount);

    await safeNotify(
      bot,
      friendId,
      `🤝 <b>${escapeHtml(userName)}</b> settled up:\n— Settled ${escapeHtml(amountText)} · Balance is now 0 —`,
      { parse_mode: 'HTML' }
    );

    return `🤝 Settled with <b>${escapeHtml(friend.display_name)}</b>:\n— Settled ${escapeHtml(amountText)} · Balance is now 0 —`;
  }

  // --- Commands ---

  bot.command('start', async (ctx) => {
    if (!ctx.from) return;
    ctx.session.pending = null;

    const userId = ctx.from.id;
    const firstName = getUserFirstName(ctx);
    const payload = ctx.match?.trim();
    const inviteLink = buildInviteLink(ctx.me.username, userId);

    if (payload) {
      const inviterId = Number(payload);
      if (!Number.isInteger(inviterId) || inviterId <= 0) {
        await ctx.reply(
          'Invalid invite link. Here is your own invite link:\n' + inviteLink
        );
        return;
      }

      if (inviterId === userId) {
        await ctx.reply(
          `That is your own invite link! Share it with a friend:\n${inviteLink}`
        );
        return;
      }

      const inviterName = await resolveInviterFirstName(bot, inviterId);
      const { alreadyLinked } = db.linkFriends(
        { id: inviterId, firstName: inviterName },
        { id: userId, firstName }
      );

      const kb = new InlineKeyboard()
        .text('📊 Balances', 'balances:refresh')
        .text('➕ Quick Add', 'add:start');

      if (alreadyLinked) {
        await ctx.reply(
          `You are already linked with <b>${escapeHtml(inviterName)}</b>!`,
          { parse_mode: 'HTML', reply_markup: kb }
        );
        return;
      }

      await ctx.reply(
        `✅ Linked with <b>${escapeHtml(inviterName)}</b>!\n` +
          `You can now track shared IOUs together.\n\n` +
          `Your invite link for other friends:\n${escapeHtml(inviteLink)}`,
        { parse_mode: 'HTML', reply_markup: kb }
      );

      await safeNotify(
        bot,
        inviterId,
        `✅ <b>${escapeHtml(firstName)}</b> joined via your invite link! You are now linked.`,
        {
          parse_mode: 'HTML',
          reply_markup: new InlineKeyboard()
            .text(`➕ Add with ${firstName}`, `add:friend:${userId}`)
            .text('📊 Balances', 'balances:refresh'),
        }
      );
      return;
    }

    const kb = new InlineKeyboard()
      .text('📊 Balances', 'balances:refresh')
      .text('➕ Quick Add', 'add:start')
      .row()
      .text('💸 Split Bill', 'split:start')
      .text('🤝 Settle Up', 'settle:menu');

    await ctx.reply(
      `<b>Welcome to Be Ene / Be Ante!</b>\n\n` +
        `• <b>በእኔ (Be Ene)</b>: Credit is on me (I owe)\n` +
        `• <b>በአንተ (Be Ante)</b>: Credit is on you (They owe)\n\n` +
        `Share this link with a friend to connect:\n` +
        `<code>${escapeHtml(inviteLink)}</code>`,
      { parse_mode: 'HTML', reply_markup: kb }
    );
  });

  bot.command('balances', async (ctx) => {
    if (!ctx.from) return;
    ctx.session.pending = null;
    const view = renderBalancesView(ctx.from.id);
    await ctx.reply(view.text, { parse_mode: 'HTML', reply_markup: view.keyboard });
  });

  bot.command('add', async (ctx) => {
    if (!ctx.from) return;
    ctx.session.pending = null;
    const picker = renderFriendPicker(
      ctx.from.id,
      'add:friend',
      '<b>➕ Quick Add</b>\nPick a friend:'
    );
    if (!picker) {
      await ctx.reply('You have no friends linked yet. Use /start to get your invite link.');
      return;
    }
    await ctx.reply(picker.text, { parse_mode: 'HTML', reply_markup: picker.keyboard });
  });

  bot.command('history', async (ctx) => {
    if (!ctx.from) return;
    ctx.session.pending = null;
    const picker = renderFriendPicker(
      ctx.from.id,
      'hist',
      '<b>📜 History</b>\nPick a friend:'
    );
    if (!picker) {
      await ctx.reply('You have no friends linked yet. Use /start to get your invite link.');
      return;
    }
    await ctx.reply(picker.text, { parse_mode: 'HTML', reply_markup: picker.keyboard });
  });

  bot.command('settle', async (ctx) => {
    if (!ctx.from) return;
    ctx.session.pending = null;
    const userId = ctx.from.id;
    const friends = db.getFriends(userId);
    if (friends.length === 0) {
      await ctx.reply('You have no friends linked yet. Use /start to get your invite link.');
      return;
    }

    const transactions = db.getAllTransactionsForUser(userId);
    const balances = computeAllFriendBalances(friends, transactions, userId);
    const unsettled = balances.filter((b) => b.net_balance !== 0);

    if (unsettled.length === 0) {
      await ctx.reply('All balances are settled (0 ETB)!', {
        reply_markup: new InlineKeyboard().text('📊 Balances', 'balances:refresh'),
      });
      return;
    }

    const keyboard = new InlineKeyboard();
    for (const b of unsettled) {
      keyboard.text(formatNetBalanceLine(b.display_name, b.net_balance), `settle:pick:${b.friend_id}`).row();
    }
    keyboard.text('❌ Cancel', 'flow:cancel');

    await ctx.reply('<b>🤝 Settle Up (መዝጋት)</b>\nPick a friend to settle to 0 ETB:', {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });
  });

  bot.command('split', async (ctx) => {
    if (!ctx.from) return;
    const friends = db.getFriends(ctx.from.id);
    if (friends.length === 0) {
      await ctx.reply('You have no friends linked yet. Use /start to get your invite link.');
      return;
    }

    ctx.session.pending = { kind: 'split_amount' };
    await ctx.reply(
      '<b>💸 Group Hangout Split</b>\n' +
        'Send the total bill amount + optional tag (<code>Cafe</code>, <code>Snack</code>, <code>Ride</code>, <code>Loan</code>, <code>Other</code>) and note.\n\n' +
        'Example: <code>900 cafe afternoon coffee</code>',
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard().text('❌ Cancel', 'flow:cancel'),
      }
    );
  });

  bot.command('cancel', async (ctx) => {
    ctx.session.pending = null;
    await ctx.reply('Cancelled current action.', {
      reply_markup: new InlineKeyboard().text('📊 Balances', 'balances:refresh'),
    });
  });

  bot.command('help', async (ctx) => {
    await ctx.reply(
      '<b>Be Ene / Be Ante Commands</b>\n\n' +
        '/start — Get your friend invite link\n' +
        '/balances — View net balances with friends\n' +
        '/add — Log a new Be Ene / Be Ante entry\n' +
        '/history — View last 10 entries, cancel latest, or get Tally\n' +
        '/settle — Zero out balance with a friend\n' +
        '/split — Split a bill equally among friends\n' +
        '/cancel — Cancel current prompt',
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard().text('📊 Balances', 'balances:refresh'),
      }
    );
  });

  // --- Callback Queries ---

  bot.callbackQuery('flow:cancel', async (ctx) => {
    ctx.session.pending = null;
    await ctx.answerCallbackQuery('Cancelled');
    await ctx.editMessageText('Cancelled.', {
      reply_markup: new InlineKeyboard().text('📊 Balances', 'balances:refresh'),
    });
  });

  bot.callbackQuery('help:show', async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      'Send /start to get your invite link, /balances to view balances, /add to log an entry, /history to view ledger, /settle to settle up, or /split to split a bill.'
    );
  });

  bot.callbackQuery('invite:link', async (ctx) => {
    if (!ctx.from) return;
    await ctx.answerCallbackQuery();
    const link = buildInviteLink(ctx.me.username, ctx.from.id);
    await ctx.reply(
      `Share this invite link with your friend:\n<code>${escapeHtml(link)}</code>`,
      { parse_mode: 'HTML' }
    );
  });

  bot.callbackQuery('balances:refresh', async (ctx) => {
    if (!ctx.from) return;
    ctx.session.pending = null;
    await ctx.answerCallbackQuery();
    const view = renderBalancesView(ctx.from.id);
    await ctx.editMessageText(view.text, { parse_mode: 'HTML', reply_markup: view.keyboard }).catch(async () => {
      await ctx.reply(view.text, { parse_mode: 'HTML', reply_markup: view.keyboard });
    });
  });

  bot.callbackQuery('add:start', async (ctx) => {
    if (!ctx.from) return;
    ctx.session.pending = null;
    await ctx.answerCallbackQuery();
    const picker = renderFriendPicker(ctx.from.id, 'add:friend', '<b>➕ Quick Add</b>\nPick a friend:');
    if (!picker) {
      await ctx.reply('You have no friends linked yet. Use /start to get your invite link.');
      return;
    }
    await ctx.editMessageText(picker.text, { parse_mode: 'HTML', reply_markup: picker.keyboard }).catch(async () => {
      await ctx.reply(picker.text, { parse_mode: 'HTML', reply_markup: picker.keyboard });
    });
  });

  bot.callbackQuery(/^add:friend:(\d+)$/, async (ctx) => {
    if (!ctx.from) return;
    const friendId = Number(ctx.match[1]);
    const friend = db.getFriend(ctx.from.id, friendId);
    await ctx.answerCallbackQuery();

    if (!friend) {
      await ctx.reply('Friend not found.');
      return;
    }

    const kb = new InlineKeyboard()
      .text('በእኔ / Be Ene (I owe)', `add:dir:${friendId}:BE_ENE`)
      .row()
      .text('በአንተ / Be Ante (They owe)', `add:dir:${friendId}:BE_ANTE`)
      .row()
      .text('❌ Cancel', 'flow:cancel');

    await ctx.editMessageText(
      `<b>➕ Quick Add with ${escapeHtml(friend.display_name)}</b>\nWho owes whom?`,
      { parse_mode: 'HTML', reply_markup: kb }
    ).catch(async () => {
      await ctx.reply(
        `<b>➕ Quick Add with ${escapeHtml(friend.display_name)}</b>\nWho owes whom?`,
        { parse_mode: 'HTML', reply_markup: kb }
      );
    });
  });

  bot.callbackQuery(/^add:dir:(\d+):(BE_ENE|BE_ANTE)$/, async (ctx) => {
    if (!ctx.from) return;
    const friendId = Number(ctx.match[1]);
    const direction = ctx.match[2] as Direction;
    const friend = db.getFriend(ctx.from.id, friendId);
    await ctx.answerCallbackQuery();

    if (!friend) {
      await ctx.reply('Friend not found.');
      return;
    }

    ctx.session.pending = {
      kind: 'quick_add',
      friendId,
      friendName: friend.display_name,
      direction,
    };

    await ctx.editMessageText(
      `<b>➕ ${escapeHtml(formatDirectionAmharic(direction))}</b> with <b>${escapeHtml(friend.display_name)}</b>\n\n` +
        `Send amount, optional tag (<code>Cafe</code>, <code>Snack</code>, <code>Ride</code>, <code>Loan</code>, <code>Other</code>), and note.\n` +
        `Example: <code>250 cafe history snack</code>`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard().text('❌ Cancel', 'flow:cancel'),
      }
    );
  });

  bot.callbackQuery(/^hist:(\d+)$/, async (ctx) => {
    if (!ctx.from) return;
    const friendId = Number(ctx.match[1]);
    await ctx.answerCallbackQuery();
    const view = renderHistoryView(ctx.from.id, friendId);
    if (!view) {
      await ctx.reply('Friend not found.');
      return;
    }
    await ctx.editMessageText(view.text, { parse_mode: 'HTML', reply_markup: view.keyboard }).catch(async () => {
      await ctx.reply(view.text, { parse_mode: 'HTML', reply_markup: view.keyboard });
    });
  });

  bot.callbackQuery(/^cancel_tx:(\d+):(\d+)$/, async (ctx) => {
    if (!ctx.from) return;
    const userId = ctx.from.id;
    const userName = getUserFirstName(ctx);
    const friendId = Number(ctx.match[1]);
    const txId = Number(ctx.match[2]);

    const cancelled = db.cancelTransaction(txId, userId, friendId);
    if (!cancelled) {
      await ctx.answerCallbackQuery({ text: 'Already cancelled or not found.', show_alert: true });
      return;
    }

    await ctx.answerCallbackQuery('Marked as cancelled');
    const view = renderHistoryView(userId, friendId);
    if (view) {
      await ctx.editMessageText(view.text, { parse_mode: 'HTML', reply_markup: view.keyboard });
    }

    const allBetween = db.getTransactionsBetween(userId, friendId);
    const netForFriend = computeNetBalance(allBetween, friendId, userId);
    const friendMirroredDir = mirrorDirection(cancelled, friendId);
    const cancelledDesc =
      cancelled.type === 'SETTLEMENT'
        ? `Settled · ${formatEtb(cancelled.amount)}`
        : formatEntrySummary(friendMirroredDir, cancelled.amount, cancelled.tag, cancelled.note);

    await safeNotify(
      bot,
      friendId,
      `⚠️ <b>${escapeHtml(userName)}</b> cancelled the latest entry:\n` +
        `<s>${escapeHtml(cancelledDesc)}</s>\n` +
        `Net: <b>${escapeHtml(formatNetBalanceShort(netForFriend, userName))}</b>`,
      { parse_mode: 'HTML' }
    );
  });

  bot.callbackQuery(/^tally:(\d+)$/, async (ctx) => {
    if (!ctx.from) return;
    const userId = ctx.from.id;
    const friendId = Number(ctx.match[1]);
    const friend = db.getFriend(userId, friendId);
    await ctx.answerCallbackQuery();

    if (!friend) {
      await ctx.reply('Friend not found.');
      return;
    }

    const allBetween = db.getTransactionsBetween(userId, friendId);
    const recent10 = allBetween.slice(0, 10).map((tx) => toMirroredTransaction(tx, userId));
    const netBalance = computeNetBalance(allBetween, userId, friendId);
    const tally = formatTallyMessage(friend.display_name, recent10, netBalance);

    await ctx.reply(
      `Copy-ready Tally:\n<pre>${escapeHtml(tally)}</pre>`,
      { parse_mode: 'HTML' }
    );
  });

  bot.callbackQuery('settle:menu', async (ctx) => {
    if (!ctx.from) return;
    const userId = ctx.from.id;
    await ctx.answerCallbackQuery();

    const friends = db.getFriends(userId);
    const transactions = db.getAllTransactionsForUser(userId);
    const unsettled = computeAllFriendBalances(friends, transactions, userId).filter(
      (b) => b.net_balance !== 0
    );

    if (unsettled.length === 0) {
      await ctx.reply('All balances are settled (0 ETB)!', {
        reply_markup: new InlineKeyboard().text('📊 Balances', 'balances:refresh'),
      });
      return;
    }

    const keyboard = new InlineKeyboard();
    for (const b of unsettled) {
      keyboard.text(formatNetBalanceLine(b.display_name, b.net_balance), `settle:pick:${b.friend_id}`).row();
    }
    keyboard.text('❌ Cancel', 'flow:cancel');

    await ctx.editMessageText('<b>🤝 Settle Up (መዝጋት)</b>\nPick a friend to settle to 0 ETB:', {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    }).catch(async () => {
      await ctx.reply('<b>🤝 Settle Up (መዝጋት)</b>\nPick a friend to settle to 0 ETB:', {
        parse_mode: 'HTML',
        reply_markup: keyboard,
      });
    });
  });

  bot.callbackQuery(/^settle:pick:(\d+)$/, async (ctx) => {
    if (!ctx.from) return;
    const friendId = Number(ctx.match[1]);
    await ctx.answerCallbackQuery();
    const message = await executeSettle(ctx, friendId);
    if (!message) return;

    const kb = new InlineKeyboard()
      .text('📜 History', `hist:${friendId}`)
      .text('📊 Balances', 'balances:refresh');

    await ctx.editMessageText(message, { parse_mode: 'HTML', reply_markup: kb }).catch(async () => {
      await ctx.reply(message, { parse_mode: 'HTML', reply_markup: kb });
    });
  });

  bot.callbackQuery('split:start', async (ctx) => {
    if (!ctx.from) return;
    await ctx.answerCallbackQuery();
    const friends = db.getFriends(ctx.from.id);
    if (friends.length === 0) {
      await ctx.reply('You have no friends linked yet. Use /start to get your invite link.');
      return;
    }

    ctx.session.pending = { kind: 'split_amount' };
    await ctx.reply(
      '<b>💸 Group Hangout Split</b>\n' +
        'Send the total bill amount + optional tag (<code>Cafe</code>, <code>Snack</code>, <code>Ride</code>, <code>Loan</code>, <code>Other</code>) and note.\n\n' +
        'Example: <code>900 cafe afternoon coffee</code>',
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard().text('❌ Cancel', 'flow:cancel'),
      }
    );
  });

  bot.callbackQuery(/^split:toggle:(\d+)$/, async (ctx) => {
    if (!ctx.from) return;
    const pending = ctx.session.pending;
    if (!pending || pending.kind !== 'split_select') {
      await ctx.answerCallbackQuery({ text: 'Split session expired. Run /split again.', show_alert: true });
      return;
    }

    const friendId = Number(ctx.match[1]);
    const idx = pending.selectedFriendIds.indexOf(friendId);
    if (idx === -1) {
      pending.selectedFriendIds.push(friendId);
    } else {
      pending.selectedFriendIds.splice(idx, 1);
    }

    await ctx.answerCallbackQuery();
    const view = buildSplitSelectView(ctx.from.id, pending);
    await ctx.editMessageText(view.text, { parse_mode: 'HTML', reply_markup: view.keyboard });
  });

  bot.callbackQuery('split:toggle_self', async (ctx) => {
    if (!ctx.from) return;
    const pending = ctx.session.pending;
    if (!pending || pending.kind !== 'split_select') {
      await ctx.answerCallbackQuery({ text: 'Split session expired. Run /split again.', show_alert: true });
      return;
    }

    pending.includeSelf = !pending.includeSelf;
    await ctx.answerCallbackQuery();
    const view = buildSplitSelectView(ctx.from.id, pending);
    await ctx.editMessageText(view.text, { parse_mode: 'HTML', reply_markup: view.keyboard });
  });

  bot.callbackQuery('split:done', async (ctx) => {
    if (!ctx.from) return;
    const userId = ctx.from.id;
    const userName = getUserFirstName(ctx);
    const pending = ctx.session.pending;

    if (!pending || pending.kind !== 'split_select') {
      await ctx.answerCallbackQuery({ text: 'Split session expired. Run /split again.', show_alert: true });
      return;
    }

    if (pending.selectedFriendIds.length === 0) {
      await ctx.answerCallbackQuery({ text: 'Select at least one friend.', show_alert: true });
      return;
    }

    const splitCount = pending.selectedFriendIds.length + (pending.includeSelf ? 1 : 0);
    const share = calculateSplitShare(pending.totalAmount, splitCount);

    if (share <= 0) {
      await ctx.answerCallbackQuery({ text: 'Split share must be at least 1 ETB.', show_alert: true });
      return;
    }

    ctx.session.pending = null;
    await ctx.answerCallbackQuery('Split saved!');

    const summaryLines: string[] = [];
    for (const friendId of pending.selectedFriendIds) {
      const friend = db.getFriend(userId, friendId);
      if (!friend) continue;

      db.createTransaction({
        from_user_id: userId,
        to_user_id: friendId,
        amount: share,
        direction: 'BE_ANTE',
        tag: pending.tag,
        note: pending.note,
        type: 'ENTRY',
      });

      const allBetween = db.getTransactionsBetween(userId, friendId);
      const netForSender = computeNetBalance(allBetween, userId, friendId);
      const netForFriend = computeNetBalance(allBetween, friendId, userId);

      summaryLines.push(
        `• <b>${escapeHtml(friend.display_name)}</b>: ${escapeHtml(
          formatEntrySummary('BE_ANTE', share, pending.tag, pending.note)
        )} (Net: ${escapeHtml(formatNetBalanceShort(netForSender))})`
      );

      await safeNotify(
        bot,
        friendId,
        `💸 <b>${escapeHtml(userName)}</b> split a bill with you:\n` +
          `<b>${escapeHtml(formatEntrySummary('BE_ENE', share, pending.tag, pending.note))}</b>\n` +
          `Net: <b>${escapeHtml(formatNetBalanceShort(netForFriend, userName))}</b>`,
        {
          parse_mode: 'HTML',
          reply_markup: new InlineKeyboard()
            .text('📜 History', `hist:${userId}`)
            .text('📊 Balances', 'balances:refresh'),
        }
      );
    }

    await ctx.editMessageText(
      `<b>✅ Split Logged (${escapeHtml(formatEtb(pending.totalAmount))} → ${escapeHtml(formatEtb(share))} each)</b>\n\n` +
        `${summaryLines.join('\n')}`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard().text('📊 Balances', 'balances:refresh'),
      }
    );
  });

  // --- Text Message Handler (Quick Add & Split Amount Input) ---

  bot.on('message:text', async (ctx) => {
    if (!ctx.from) return;
    const pending = ctx.session.pending;
    if (!pending) return;

    const text = ctx.message.text.trim();
    if (text.startsWith('/')) return;

    if (pending.kind === 'quick_add') {
      const parsed = parseAmountTagNote(text);
      if (!parsed) {
        await ctx.reply(
          'Could not find a valid amount. Send something like:\n<code>250 cafe history snack</code>',
          {
            parse_mode: 'HTML',
            reply_markup: new InlineKeyboard().text('❌ Cancel', 'flow:cancel'),
          }
        );
        return;
      }

      const userId = ctx.from.id;
      const userName = getUserFirstName(ctx);
      const { friendId, friendName, direction } = pending;

      ctx.session.pending = null;

      db.createTransaction({
        from_user_id: userId,
        to_user_id: friendId,
        amount: parsed.amount,
        direction,
        tag: parsed.tag,
        note: parsed.note,
        type: 'ENTRY',
      });

      const allBetween = db.getTransactionsBetween(userId, friendId);
      const netForSender = computeNetBalance(allBetween, userId, friendId);
      const netForFriend = computeNetBalance(allBetween, friendId, userId);

      const senderSummary = formatEntrySummary(direction, parsed.amount, parsed.tag, parsed.note);
      const friendDirection: Direction = direction === 'BE_ENE' ? 'BE_ANTE' : 'BE_ENE';
      const friendSummary = formatEntrySummary(friendDirection, parsed.amount, parsed.tag, parsed.note);

      await ctx.reply(
        `✅ Saved with <b>${escapeHtml(friendName)}</b>:\n` +
          `<b>${escapeHtml(senderSummary)}</b>\n` +
          `Net: <b>${escapeHtml(formatNetBalanceShort(netForSender, friendName))}</b>`,
        {
          parse_mode: 'HTML',
          reply_markup: new InlineKeyboard()
            .text('📜 History', `hist:${friendId}`)
            .text('➕ Add Again', `add:friend:${friendId}`)
            .row()
            .text('📊 Balances', 'balances:refresh'),
        }
      );

      await safeNotify(
        bot,
        friendId,
        `🔔 <b>${escapeHtml(userName)}</b> logged:\n` +
          `<b>${escapeHtml(friendSummary)}</b>\n` +
          `Net: <b>${escapeHtml(formatNetBalanceShort(netForFriend, userName))}</b>`,
        {
          parse_mode: 'HTML',
          reply_markup: new InlineKeyboard()
            .text('📜 History', `hist:${userId}`)
            .text('📊 Balances', 'balances:refresh'),
        }
      );
      return;
    }

    if (pending.kind === 'split_amount') {
      const parsed = parseAmountTagNote(text);
      if (!parsed) {
        await ctx.reply(
          'Could not find a valid bill amount. Send something like:\n<code>900 cafe afternoon coffee</code>',
          {
            parse_mode: 'HTML',
            reply_markup: new InlineKeyboard().text('❌ Cancel', 'flow:cancel'),
          }
        );
        return;
      }

      const nextState: SplitSelectSession = {
        kind: 'split_select',
        totalAmount: parsed.amount,
        tag: parsed.tag,
        note: parsed.note,
        selectedFriendIds: [],
        includeSelf: false,
      };
      ctx.session.pending = nextState;

      const view = buildSplitSelectView(ctx.from.id, nextState);
      await ctx.reply(view.text, { parse_mode: 'HTML', reply_markup: view.keyboard });
    }
  });

  return bot;
}
