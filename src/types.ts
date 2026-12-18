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
