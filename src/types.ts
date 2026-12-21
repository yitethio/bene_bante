export interface Env {
  BOT_TOKEN: string;
  DB: D1Database;
}

export type Direction = 'BE_ENE' | 'BE_ANTE';

export type Tag = 'Cafe' | 'Snack' | 'Ride' | 'Loan' | 'Other';

export type TransactionType = 'ENTRY' | 'SETTLEMENT';

export interface FriendRecord {
  user_id: number;
  friend_id: number;
  display_name: string;
  created_at: string;
}

export interface TransactionRecord {
  id: number;
  from_user_id: number;
  to_user_id: number;
  amount: number;
  direction: Direction;
  tag: Tag;
  note: string;
  type: TransactionType;
  is_cancelled: number;
  client_request_id?: string | null;
  group_tx_id?: string | null;
  created_at: string;
}

export interface CreateTransactionInput {
  from_user_id: number;
  to_user_id: number;
  amount: number;
  direction: Direction;
  tag: Tag;
  note: string;
  type: TransactionType;
  client_request_id?: string;
  group_tx_id?: string;
}

export interface MirroredTransaction {
  id: number;
  amount: number;
  viewer_direction: Direction;
  tag: Tag;
  note: string;
  type: TransactionType;
  is_cancelled: boolean;
  created_at: string;
  logged_by_self: boolean;
}

export interface FriendBalance {
  friend_id: number;
  display_name: string;
  /**
   * Net balance from the viewer's perspective:
   *  > 0 => Friend owes viewer (Be Ante)
   *  < 0 => Viewer owes friend (Be Ene)
   *  = 0 => Settled
   */
  net_balance: number;
}

export interface ParsedAmountInput {
  amount: number;
  tag: Tag;
  note: string;
}

export interface QuickAddState {
  kind: 'quick_add';
  friendId: number;
  friendName: string;
  direction: Direction;
}

export interface SplitAmountState {
  kind: 'split_amount';
}

export interface SplitSelectState {
  kind: 'split_select';
  totalAmount: number;
  tag: Tag;
  note: string;
  selectedFriendIds: number[];
  includeSelf: boolean;
}

export interface SummaryBalanceItem {
  friend_id: number;
  friend_name: string;
  /**
   * Signed net balance from the Mini App user's perspective:
   *  > 0 => I owe them (Be Ene)
   *  < 0 => They owe me / repayment or offset purchase (Be Ante)
   *  = 0 => Settled
   */
  net_balance: number;
  last_note: string;
  last_created_at: string | null;
}

export interface RecentEntryItem {
  id: number;
  friend_id?: number;
  friend_name: string;
  signed_amount: number;
  tag: Tag;
  note: string;
  type: TransactionType;
  group_tx_id?: string | null;
  created_at: string;
}

export interface FriendLedgerEntry extends RecentEntryItem {
  running_balance: number;
  logged_by_self: boolean;
}

export interface FriendDetailResult {
  friend_id: number;
  friend_name: string;
  net_balance: number;
  entries: FriendLedgerEntry[];
}

export interface CreateMiniAppEntryInput {
  userId: number;
  friendId?: number;
  friendName: string;
  signedAmount: number;
  note: string;
  tag?: Tag;
  clientRequestId: string;
}

export interface CreateMiniAppEntryResult {
  created: boolean;
  entry: RecentEntryItem;
  friend_id: number;
  friend_name: string;
  net_balance: number;
}

export interface SplitParticipantInput {
  target: 'self' | 'friend';
  friend_id?: number;
  friend_name?: string;
  amount: number;
}

export interface CreateSplitBillInput {
  userId: number;
  totalAmount: number;
  note: string;
  payer: 'self' | { friend_id?: number; friend_name: string };
  participants: SplitParticipantInput[];
  groupTxId: string;
  clientRequestId: string;
}

export interface CreateSplitBillResult {
  created: boolean;
  group_tx_id: string;
  entries: RecentEntryItem[];
}

export interface SettleFriendInput {
  userId: number;
  friendId?: number;
  friendName: string;
  amount?: number;
  note: string;
  clientRequestId: string;
}

export interface SettleFriendResult {
  created: boolean;
  friend_id: number;
  friend_name: string;
  settled_amount: number;
  net_balance: number;
  entry: RecentEntryItem;
}

export type PendingFlow = QuickAddState | SplitAmountState | SplitSelectState | null;

export type PaymentMethod = 'telebirr' | 'cbe';

export interface PaymentDetails {
  method: PaymentMethod;
  account: string;
  account_name: string;
}
