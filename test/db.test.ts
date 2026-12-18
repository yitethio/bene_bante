import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SqliteLedgerDb } from '../src/db';
import { buildSettlementInput, computeNetBalance } from '../src/ledger';

describe('SqliteLedgerDb', () => {
  it('links friends bilaterally, logs entries, settles, and cancels latest entry', () => {
    const db = new SqliteLedgerDb(':memory:');
    db.init();

    const first = db.linkFriends({ id: 1, firstName: 'Abebe' }, { id: 2, firstName: 'Sara' });
    assert.equal(first.alreadyLinked, false);

    const second = db.linkFriends({ id: 1, firstName: 'Abebe' }, { id: 2, firstName: 'Sara' });
    assert.equal(second.alreadyLinked, true);

    assert.equal(db.getFriends(1).length, 1);
    assert.equal(db.getFriends(1)[0].display_name, 'Sara');
    assert.equal(db.getFriends(2)[0].display_name, 'Abebe');

    const tx1 = db.createTransaction({
      from_user_id: 1,
      to_user_id: 2,
      amount: 250,
      direction: 'BE_ANTE',
      tag: 'Cafe',
      note: 'macchiato',
      type: 'ENTRY',
    });

    const tx2 = db.createTransaction({
      from_user_id: 2,
      to_user_id: 1,
      amount: 100,
      direction: 'BE_ANTE',
      tag: 'Snack',
      note: 'kolo',
      type: 'ENTRY',
    });

    let between = db.getTransactionsBetween(1, 2);
    assert.equal(between.length, 2);
    assert.equal(computeNetBalance(between, 1, 2), 150);
    assert.equal(computeNetBalance(between, 2, 1), -150);

    // Cancel latest active entry (tx2)
    const latest = db.getLatestActiveTransaction(1, 2);
    assert.equal(latest?.id, tx2.id);
    const cancelled = db.cancelTransaction(tx2.id, 1, 2);
    assert.equal(cancelled?.is_cancelled, 1);

    between = db.getTransactionsBetween(1, 2);
    assert.equal(computeNetBalance(between, 1, 2), 250);

    // Settle remaining 250 ETB
    const settlement = buildSettlementInput(1, 2, computeNetBalance(between, 1, 2));
    assert.ok(settlement);
    db.createTransaction(settlement);

    between = db.getTransactionsBetween(1, 2);
    assert.equal(computeNetBalance(between, 1, 2), 0);
    assert.equal(computeNetBalance(between, 2, 1), 0);
    assert.equal(between.length, 3);
    assert.ok(tx1.id > 0);

    db.close();
  });
});
