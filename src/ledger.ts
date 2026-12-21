import {
  CreateTransactionInput,
  Direction,
  FriendBalance,
  FriendRecord,
  MirroredTransaction,
  ParsedAmountInput,
  Tag,
  TransactionRecord,
} from './types';

export const KNOWN_TAGS: readonly Tag[] = ['Cafe', 'Snack', 'Ride', 'Loan', 'Other'] as const;

const TAG_LOOKUP: Record<string, Tag> = {
  cafe: 'Cafe',
  snack: 'Snack',
  ride: 'Ride',
  loan: 'Loan',
  other: 'Other',
};

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatEtb(amount: number): string {
  const rounded = roundMoney(amount);
  if (Number.isInteger(rounded)) {
    return `${rounded} ETB`;
  }
  return `${rounded.toFixed(2).replace(/\.?0+$/, '')} ETB`;
}

/**
 * Returns the transaction direction from `viewerId`'s perspective.
 * - BE_ENE: viewer owes the friend
 * - BE_ANTE: friend owes the viewer
 */
export function mirrorDirection(
  tx: Pick<TransactionRecord, 'from_user_id' | 'to_user_id' | 'direction'>,
  viewerId: number
): Direction {
  if (tx.from_user_id === viewerId) {
    return tx.direction;
  }
  if (tx.to_user_id === viewerId) {
    return tx.direction === 'BE_ENE' ? 'BE_ANTE' : 'BE_ENE';
  }
  throw new Error(`User ${viewerId} is not a participant of transaction`);
}

export function toMirroredTransaction(tx: TransactionRecord, viewerId: number): MirroredTransaction {
  return {
    id: tx.id,
    amount: tx.amount,
    viewer_direction: mirrorDirection(tx, viewerId),
    tag: tx.tag,
    note: tx.note,
    type: tx.type,
    is_cancelled: tx.is_cancelled === 1,
    created_at: tx.created_at,
    logged_by_self: tx.from_user_id === viewerId,
  };
}

/**
 * Computes net balance between `viewerId` and `friendId` from `viewerId`'s perspective.
 *  > 0 => Friend owes viewer (Be Ante)
 *  < 0 => Viewer owes friend (Be Ene)
 *  = 0 => Settled
 */
export function computeNetBalance(
  transactions: TransactionRecord[],
  viewerId: number,
  friendId: number
): number {
  let net = 0;

  for (const tx of transactions) {
    if (tx.is_cancelled === 1) continue;
    const isPair =
      (tx.from_user_id === viewerId && tx.to_user_id === friendId) ||
      (tx.from_user_id === friendId && tx.to_user_id === viewerId);
    if (!isPair) continue;

    const dir = mirrorDirection(tx, viewerId);
    if (dir === 'BE_ANTE') {
      net += tx.amount;
    } else {
      net -= tx.amount;
    }
  }

  const rounded = roundMoney(net);
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function computeAllFriendBalances(
  friends: FriendRecord[],
  transactions: TransactionRecord[],
  viewerId: number
): FriendBalance[] {
  return friends.map((friend) => ({
    friend_id: friend.friend_id,
    display_name: friend.display_name,
    net_balance: computeNetBalance(transactions, viewerId, friend.friend_id),
  }));
}

/**
 * Builds the SETTLEMENT transaction needed to bring `currentNetBalance` to 0.
 */
export function buildSettlementInput(
  viewerId: number,
  friendId: number,
  currentNetBalance: number
): CreateTransactionInput | null {
  const rounded = roundMoney(currentNetBalance);
  if (rounded === 0) {
    return null;
  }

  // If currentNetBalance > 0, friend owes viewer; logging BE_ENE of that amount zeroes it out.
  // If currentNetBalance < 0, viewer owes friend; logging BE_ANTE of |amount| zeroes it out.
  return {
    from_user_id: viewerId,
    to_user_id: friendId,
    amount: Math.abs(rounded),
    direction: rounded > 0 ? 'BE_ENE' : 'BE_ANTE',
    tag: 'Other',
    note: 'Settlement',
    type: 'SETTLEMENT',
  };
}

/**
 * Parses quick text such as:
 * - "250 cafe history snack" -> { amount: 250, tag: 'Cafe', note: 'history snack' }
 * - "150 buna" -> { amount: 150, tag: 'Other', note: 'buna' }
 * - "300" -> { amount: 300, tag: 'Other', note: '' }
 */
export function parseAmountTagNote(rawInput: string): ParsedAmountInput | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const tokens = trimmed.split(/\s+/);
  let amount: number | null = null;
  let amountIdx = -1;

  for (let i = 0; i < tokens.length; i++) {
    const cleaned = tokens[i].replace(/,/g, '');
    if (/^\d+(\.\d{1,2})?$/.test(cleaned)) {
      const parsed = Number(cleaned);
      if (Number.isFinite(parsed) && parsed > 0) {
        amount = roundMoney(parsed);
        amountIdx = i;
        break;
      }
    }
  }

  if (amount === null || amountIdx === -1) {
    return null;
  }

  const remaining = tokens.filter((_, idx) => idx !== amountIdx);
  let tag: Tag = 'Other';
  let tagIdx = -1;

  for (let i = 0; i < remaining.length; i++) {
    const normalized = remaining[i].toLowerCase().replace(/[^a-z]/g, '');
    if (normalized && TAG_LOOKUP[normalized]) {
      tag = TAG_LOOKUP[normalized];
      tagIdx = i;
      break;
    }
  }

  const noteTokens = remaining.filter((_, idx) => idx !== tagIdx);
  const note = noteTokens.join(' ').trim();

  return { amount, tag, note };
}

export function calculateSplitShare(totalAmount: number, splitCount: number): number {
  if (splitCount <= 0) {
    throw new Error('splitCount must be positive');
  }
  return Math.round(totalAmount / splitCount);
}

export function formatDirectionLabel(direction: Direction): string {
  return direction === 'BE_ENE' ? 'Be Ene' : 'Be Ante';
}

export function formatDirectionAmharic(direction: Direction): string {
  return direction === 'BE_ENE' ? 'በእኔ / Be Ene' : 'በአንተ / Be Ante';
}

export function formatNetBalanceLine(friendName: string, netBalance: number): string {
  if (netBalance > 0) {
    return `${friendName} — ${formatEtb(netBalance)} Be Ante (owes you)`;
  }
  if (netBalance < 0) {
    return `${friendName} — ${formatEtb(Math.abs(netBalance))} Be Ene (you owe)`;
  }
  return `${friendName} — Settled (0 ETB)`;
}

export function formatNetBalanceShort(netBalance: number, friendName?: string): string {
  if (netBalance > 0) {
    return friendName
      ? `${formatEtb(netBalance)} Be Ante (${friendName} owes you)`
      : `${formatEtb(netBalance)} Be Ante (owes you)`;
  }
  if (netBalance < 0) {
    return friendName
      ? `${formatEtb(Math.abs(netBalance))} Be Ene (you owe ${friendName})`
      : `${formatEtb(Math.abs(netBalance))} Be Ene (you owe)`;
  }
  return 'Settled (0 ETB)';
}

export function formatEntrySummary(
  direction: Direction,
  amount: number,
  tag: Tag,
  note?: string
): string {
  const parts = [formatDirectionLabel(direction), formatEtb(amount), tag];
  if (note && note.trim()) {
    parts.push(note.trim());
  }
  return parts.join(' · ');
}

export function formatShortDate(sqliteTimestamp: string): string {
  // SQLite datetime('now') produces 'YYYY-MM-DD HH:MM:SS' in UTC.
  const iso = sqliteTimestamp.includes('T')
    ? sqliteTimestamp
    : `${sqliteTimestamp.replace(' ', 'T')}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return sqliteTimestamp.slice(0, 10);
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatMirroredHistoryLine(tx: MirroredTransaction): string {
  const date = formatShortDate(tx.created_at);
  const base =
    tx.type === 'SETTLEMENT'
      ? `Settled · ${formatEtb(tx.amount)}`
      : formatEntrySummary(tx.viewer_direction, tx.amount, tx.tag, tx.note);

  if (tx.is_cancelled) {
    return `[Cancelled] ${date} · ${base}`;
  }
  return `${date} · ${base}`;
}

export function formatTallyMessage(
  friendName: string,
  mirroredTransactions: MirroredTransaction[],
  netBalance: number
): string {
  const active = mirroredTransactions.filter((t) => !t.is_cancelled);
  // Most recent first in input; display chronologically for readability
  const chronological = [...active].reverse();

  const lines: string[] = [`Be Ene / Be Ante — Tally with ${friendName}`, ''];
  if (chronological.length === 0) {
    lines.push('No active entries.');
  } else {
    for (const tx of chronological) {
      lines.push(`• ${formatMirroredHistoryLine(tx)}`);
    }
  }
  lines.push('');
  lines.push(`Net Balance: ${formatNetBalanceShort(netBalance, friendName)}`);
  return lines.join('\n');
}

export const REMINDER_COOLDOWN_MS = 60 * 60 * 1000;

/** Validates and normalises payment details from a request body. Returns an error string on failure. */
export function parsePaymentDetails(
  input: unknown
): { ok: true; value: { method: 'telebirr' | 'cbe'; account: string; account_name: string } } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid request body' };
  }
  const p = input as Record<string, unknown>;
  if (p.method !== 'telebirr' && p.method !== 'cbe') {
    return { ok: false, error: 'method must be telebirr or cbe' };
  }
  const account = typeof p.account === 'string' ? p.account.replace(/\s+/g, ' ').trim() : '';
  const accountName = typeof p.account_name === 'string' ? p.account_name.replace(/\s+/g, ' ').trim() : '';
  if (!/^[0-9+\- ]{6,24}$/.test(account)) {
    return { ok: false, error: 'Enter a valid phone or account number (digits only)' };
  }
  if (accountName.length > 60) {
    return { ok: false, error: 'Account name is too long' };
  }
  return { ok: true, value: { method: p.method, account, account_name: accountName } };
}

/** Builds the plain-text nudge sent to a friend who owes money. */
export function buildReminderMessage(input: {
  senderName: string;
  amount: number;
  method: 'telebirr' | 'cbe';
  account: string;
  accountName: string;
}): string {
  const amount = input.amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const methodLabel = input.method === 'telebirr' ? 'Telebirr' : 'CBE';
  const lines = [
    `Hi! A friendly reminder from ${input.senderName}: you owe them ${amount} ETB.`,
    '',
    `Pay via ${methodLabel}: ${input.account}`,
  ];
  if (input.accountName) {
    lines.push(`Account name: ${input.accountName}`);
  }
  lines.push('', 'Thank you! 🙏');
  return lines.join('\n');
}
