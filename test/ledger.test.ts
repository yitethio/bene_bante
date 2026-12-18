import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSettlementInput,
  calculateSplitShare,
  computeNetBalance,
  formatEntrySummary,
  formatMirroredHistoryLine,
  formatNetBalanceLine,
  formatTallyMessage,
  mirrorDirection,
  parseAmountTagNote,
  toMirroredTransaction,
} from '../src/ledger';
import { TransactionRecord } from '../src/types';

const makeTx = (overrides: Partial<TransactionRecord> = {}): TransactionRecord => ({
  id: 1,
  from_user_id: 100,
  to_user_id: 200,
  amount: 250,
  direction: 'BE_ANTE',
  tag: 'Cafe',
  note: '',
  type: 'ENTRY',
  is_cancelled: 0,
  created_at: '2026-12-18 12:00:00',
  ...overrides,
});

describe('Ledger domain math & mirror perspective', () => {
  it('mirrors BE_ANTE logged by A as BE_ENE for B', () => {
    const tx = makeTx({ from_user_id: 100, to_user_id: 200, direction: 'BE_ANTE', amount: 250, tag: 'Cafe' });

    assert.equal(mirrorDirection(tx, 100), 'BE_ANTE');
    assert.equal(mirrorDirection(tx, 200), 'BE_ENE');

    assert.equal(formatEntrySummary(mirrorDirection(tx, 100), tx.amount, tx.tag, tx.note), 'Be Ante · 250 ETB · Cafe');
    assert.equal(formatEntrySummary(mirrorDirection(tx, 200), tx.amount, tx.tag, tx.note), 'Be Ene · 250 ETB · Cafe');
  });

  it('computes net balances accurately from both perspectives and ignores cancelled rows', () => {
    const txs: TransactionRecord[] = [
      makeTx({ id: 1, from_user_id: 100, to_user_id: 200, amount: 500, direction: 'BE_ANTE' }), // 200 owes 100: +500 for 100
      makeTx({ id: 2, from_user_id: 200, to_user_id: 100, amount: 150, direction: 'BE_ANTE' }), // 100 owes 200: -150 for 100
      makeTx({ id: 3, from_user_id: 100, to_user_id: 200, amount: 999, direction: 'BE_ENE', is_cancelled: 1 }), // ignored
    ];

    assert.equal(computeNetBalance(txs, 100, 200), 350);
    assert.equal(computeNetBalance(txs, 200, 100), -350);

    assert.equal(formatNetBalanceLine('Abebe', 350), 'Abebe — 350 ETB Be Ante (owes you)');
    assert.equal(formatNetBalanceLine('Sara', -150), 'Sara — 150 ETB Be Ene (you owe)');
    assert.equal(formatNetBalanceLine('Dawit', 0), 'Dawit — Settled (0 ETB)');
  });

  it('builds a settlement entry that zeroes net balance from both perspectives', () => {
    const existing = [
      makeTx({ id: 1, from_user_id: 100, to_user_id: 200, amount: 350, direction: 'BE_ANTE' }),
    ];

    const netA = computeNetBalance(existing, 100, 200);
    assert.equal(netA, 350);

    const settlementInput = buildSettlementInput(100, 200, netA);
    assert.ok(settlementInput);
    assert.equal(settlementInput.type, 'SETTLEMENT');
    assert.equal(settlementInput.amount, 350);
    assert.equal(settlementInput.direction, 'BE_ENE');

    const withSettlement = [...existing, makeTx({ id: 2, ...settlementInput })];
    assert.equal(computeNetBalance(withSettlement, 100, 200), 0);
    assert.equal(computeNetBalance(withSettlement, 200, 100), 0);
  });

  it('builds a settlement entry when viewer owes the friend', () => {
    const existing = [
      makeTx({ id: 1, from_user_id: 100, to_user_id: 200, amount: 150, direction: 'BE_ENE' }),
    ];
    const netA = computeNetBalance(existing, 100, 200);
    assert.equal(netA, -150);

    const settlementInput = buildSettlementInput(100, 200, netA);
    assert.ok(settlementInput);
    assert.equal(settlementInput.direction, 'BE_ANTE');
    assert.equal(settlementInput.amount, 150);

    const withSettlement = [...existing, makeTx({ id: 2, ...settlementInput })];
    assert.equal(computeNetBalance(withSettlement, 100, 200), 0);
    assert.equal(computeNetBalance(withSettlement, 200, 100), 0);
  });
});

describe('Quick add & split parsing', () => {
  it('parses amount, optional tag, and remaining note', () => {
    assert.deepEqual(parseAmountTagNote('250 cafe history snack'), {
      amount: 250,
      tag: 'Cafe',
      note: 'history snack',
    });

    assert.deepEqual(parseAmountTagNote('1,200 ride bole to piassa'), {
      amount: 1200,
      tag: 'Ride',
      note: 'bole to piassa',
    });

    assert.deepEqual(parseAmountTagNote('150 buna'), {
      amount: 150,
      tag: 'Other',
      note: 'buna',
    });

    assert.deepEqual(parseAmountTagNote('300'), {
      amount: 300,
      tag: 'Other',
      note: '',
    });

    assert.equal(parseAmountTagNote('coffee only'), null);
    assert.equal(parseAmountTagNote('0 cafe'), null);
  });

  it('rounds split shares to the nearest whole ETB', () => {
    assert.equal(calculateSplitShare(1000, 3), 333);
    assert.equal(calculateSplitShare(1000, 6), 167);
    assert.equal(calculateSplitShare(900, 2), 450);
  });

  it('formats mirrored history and tally messages cleanly', () => {
    const txs = [
      makeTx({ id: 2, from_user_id: 100, to_user_id: 200, amount: 100, direction: 'BE_ENE', tag: 'Snack', note: 'tea' }),
      makeTx({ id: 1, from_user_id: 100, to_user_id: 200, amount: 250, direction: 'BE_ANTE', tag: 'Cafe', note: '' }),
    ];

    const mirroredForB = txs.map((t) => toMirroredTransaction(t, 200));
    assert.match(formatMirroredHistoryLine(mirroredForB[0]), /Be Ante · 100 ETB · Snack · tea/);
    assert.match(formatMirroredHistoryLine(mirroredForB[1]), /Be Ene · 250 ETB · Cafe/);

    const tally = formatTallyMessage('Abebe', mirroredForB, -150);
    assert.match(tally, /Tally with Abebe/);
    assert.match(tally, /Net Balance: 150 ETB Be Ene \(you owe Abebe\)/);
  });
});
