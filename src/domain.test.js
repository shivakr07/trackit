import test from 'node:test';
import assert from 'node:assert/strict';
import { positiveAmount, monthSummary, groupByDay, parseSms, createTransaction, validateBackup } from './domain.js';
import { barsOf, rangeOf } from './periods.js';

test('daily spending and day groups count expenses only, in the right day', () => {
  const at = (day, hour, amount, type = 'debit') => ({ amount, type, transaction_date: new Date(2026, 11, day, hour).getTime() });
  const rows = [at(31, 23, 5), at(2, 20, 0.1), at(2, 0, 0.2), at(1, 9, 50, 'credit')];
  const days = barsOf([...rows, { amount: 9, type: 'debit', transaction_date: new Date(2027, 0, 2).getTime() }], rangeOf('1M', 0, new Date(2026, 11, 10))).map(bar => bar.amount);
  assert.equal(days.length, 31);
  assert.deepEqual([days[0], days[1], days[30]], [0, 0.3, 5]);
  assert.deepEqual(groupByDay(rows).map(group => [new Date(group.day).getDate(), group.items.length, group.spent]), [[31, 1, 5], [2, 2, 0.3], [1, 1, 0]]);
});

test('amounts reject malformed, negative and fractional-cent input', () => {
  assert.equal(positiveAmount('1,234.50'), 1234.5);
  for (const value of ['0', '-5', '1.005', '', '1x', Infinity, null]) assert.throws(() => positiveAmount(value));
});

test('monthly totals use cents and exclude the next month', () => {
  const date = new Date(2026, 11, 10);
  const rows = [
    { amount: 10, type: 'credit', transaction_date: date.getTime() },
    { amount: 0.1, type: 'debit', category_name: 'Food', transaction_date: date.getTime() },
    { amount: 0.2, type: 'debit', category_name: 'Food', transaction_date: date.getTime() },
    { amount: 100, type: 'debit', transaction_date: new Date(2027, 0, 1).getTime() },
  ];
  const result = monthSummary(rows, date);
  assert.equal(result.spending, 0.3);
  assert.equal(result.saved, 9.7);
  assert.equal(result.count, 3);
});

test('SMS import extracts expense and ignores the available balance', () => {
  const result = parseSms('Avl Bal INR 5,000. Your account debited INR 250.50 at Zomato on 29 Dec.');
  assert.equal(result.amount, 250.5);
  assert.equal(result.type, 'debit');
  assert.equal(result.category_name, 'Food & Drinks');
  assert.equal(result.sms_hash, parseSms('Avl Bal INR 5,000. Your account debited INR 250.50 at Zomato on 29 Dec.').sms_hash);
});

test('SMS import accepts credits but rejects OTPs, failures and marketing', () => {
  assert.equal(parseSms('INR 1500 credited from Employer on 29 Dec.').type, 'credit');
  for (const text of ['OTP 1234 for purchase INR 500', 'INR 500 payment failed', 'Cashback offer INR 200', 'Balance INR 3000']) assert.equal(parseSms(text), null);
});

test('manual transactions retain the recovered field contract', () => {
  const result = createTransaction({ amount: '200', type: 'debit', merchant: 'Groceries', categoryId: 'cat-02' });
  assert.equal(result.bucket_id, 'essentials');
  assert.equal(result.payment_mode, 'manual');
  assert.equal(result.sms_hash, null);
  assert.throws(() => createTransaction({ amount: 10, type: 'invalid' }));
});

test('backups reject invalid state before replacing local data', () => {
  assert.throws(() => validateBackup({}));
  const settings = { displayName: '', monthlyIncome: 0, onboardingDone: false, allocations: { essentials: 50, fun: 20, goals: 20, savings: 10 } };
  const backup = { format: 'trackit-recovered-v1', transactions: [], goals: [], deposits: [], wants: [], buckets: [], settings };
  assert.equal(validateBackup(backup), backup);
  assert.throws(() => validateBackup({ ...backup, transactions: [{ id: 'bad', amount: -1 }] }));
  assert.throws(() => validateBackup({ ...backup, settings: {} }));
  assert.throws(() => validateBackup({ ...backup, settings: { ...settings, allocations: { essentials: 200 } } }));
});