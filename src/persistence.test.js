import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createSqliteStore, emptyData } from './persistence.js';
import { createTransaction } from './domain.js';

test('recovered schema persists transactions and goal deposits atomically', () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON');
  sqlite.exec(JSON.parse(readFileSync(new URL('./schema.json', import.meta.url), 'utf8')));
  const database = {
    getFirstSync: (sql, parameters) => sqlite.prepare(sql).get(...parameters),
    runSync: (sql, parameters = []) => sqlite.prepare(sql).run(...parameters),
    withTransactionSync: operation => {
      sqlite.exec('BEGIN');
      try { operation(); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
  try {
    const store = createSqliteStore(database);
    const data = emptyData();
    data.transactions.push(createTransaction({ amount: '250.50', type: 'debit', merchant: 'Zomato' }));
    data.goals.push({ id: 'goal-1', name: 'Trip', target_amount: 5000, saved_amount: 100, status: 'active' });
    data.deposits.push({ id: 'deposit-1', goal_id: 'goal-1', amount: 100, source: 'manual', deposited_at: Date.now() });
    store.save(data);
    assert.deepEqual(store.load(), data);
    assert.equal(sqlite.prepare('SELECT amount FROM transactions').get().amount, 250.5);
    const invalid = structuredClone(data);
    invalid.transactions.push({ ...data.transactions[0], id: 'another', sms_hash: 'same' });
    invalid.transactions[0].sms_hash = 'same';
    assert.throws(() => store.save(invalid));
    assert.deepEqual(store.load(), data);
  } finally { sqlite.close(); }
});