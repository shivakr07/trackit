import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyData } from './persistence.js';
import { discardOne, equalShares, quickSettle, settleOne, shareAmounts, splitQueue } from './settle.js';

const date = new Date(2026, 11, 20).getTime();
const waiting = (id, amount, categoryId = 'cat-12', type = 'debit') => ({ id, amount, type, categoryId, merchant: `Shop ${id}`, paymentMode: 'UPI', source: 'PhonePe', date });
const withQueue = queue => ({ ...emptyData(), queue });
const byCategory = data => data.transactions.reduce((totals, item) => ({ ...totals, [item.category_id]: Math.round(((totals[item.category_id] || 0) + item.amount) * 100) / 100 }), {});

test('quick settle uses each suggested category and empties the queue', () => {
  const data = quickSettle(withQueue([waiting('a', 240, 'cat-01'), waiting('b', 60, 'cat-03'), waiting('c', 500, 'cat-11', 'credit')]));
  assert.equal(data.queue.length, 0);
  assert.deepEqual(byCategory(data), { 'cat-01': 240, 'cat-03': 60, 'cat-11': 500 });
  assert.ok(data.transactions.every(item => item.transaction_date === date));
});

test('an equal split never loses a paisa', () => {
  assert.deepEqual(shareAmounts(100, equalShares(['a', 'b', 'c'])).map(item => item.amount), [33.34, 33.33, 33.33]);
  const data = splitQueue(withQueue([waiting('a', 70.01), waiting('b', 29.99)]), equalShares(['cat-01', 'cat-02', 'cat-03']));
  assert.deepEqual(byCategory(data), { 'cat-01': 33.34, 'cat-02': 33.33, 'cat-03': 33.33 });
});

test('a proportional split covers spending only and keeps income as income', () => {
  const data = splitQueue(withQueue([waiting('a', 600), waiting('b', 400), waiting('c', 5000, 'cat-11', 'credit')]), [{ categoryId: 'cat-01', percent: '70' }, { categoryId: 'cat-04', percent: '30' }]);
  assert.deepEqual(byCategory(data), { 'cat-01': 700, 'cat-04': 300, 'cat-11': 5000 });
  assert.equal(data.queue.length, 0);
});

test('shares that do not add up are rejected', () => {
  assert.throws(() => shareAmounts(100, [{ categoryId: 'a', percent: 60 }, { categoryId: 'b', percent: 30 }]), /100%/);
  assert.throws(() => shareAmounts(100, [{ categoryId: 'a', percent: 100 }, { categoryId: 'b', percent: '' }]), /more than 0%/);
  assert.throws(() => shareAmounts(100, []), /at least one/);
});

test('one-by-one sorting saves or drops only the chosen payment', () => {
  const start = withQueue([waiting('a', 10), waiting('b', 20)]);
  const sorted = settleOne(start, 'a', 'cat-02');
  assert.deepEqual([sorted.queue.map(item => item.id), byCategory(sorted)], [['b'], { 'cat-02': 10 }]);
  const dropped = discardOne(sorted, 'b');
  assert.deepEqual([dropped.queue.length, dropped.transactions.length], [0, 1]);
  assert.throws(() => settleOne(dropped, 'a', 'cat-02'), /already sorted/);
});
