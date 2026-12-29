import test from 'node:test';
import assert from 'node:assert/strict';
import { addTransaction, changeCategory } from './actions.js';
import { monthSummary } from './domain.js';
import { groupSummary, myShare } from './group.js';
import { emptyData } from './persistence.js';
import { settleOne } from './settle.js';

const people = value => ({ mode: 'people', people: value, share: '' });
const share = value => ({ mode: 'share', people: '', share: value });

test('spending counts only my share while Group Spend keeps the full bill', () => {
  let data = addTransaction(emptyData(), { amount: '1000', type: 'debit', merchant: 'Shop', categoryId: 'cat-04' });
  data = addTransaction(data, { amount: '300', type: 'debit', merchant: 'Dinner', categoryId: 'cat-01', group: people('3') });
  assert.equal(monthSummary(data.transactions).spending, 1100);
  const { paid, mine, others } = groupSummary(data.transactions);
  assert.deepEqual([paid, mine, others], [300, 100, 200]);
});

test('a known share skips the calculation', () => assert.equal(myShare(300, share('120')), 120));

test('impossible group details are rejected', () => {
  for (const group of [people('1'), people('2.5'), people(''), share('301'), share('0')]) assert.throws(() => myShare(300, group));
});

test('a waiting payment can be sorted as a group expense', () => {
  const item = { id: 'a', amount: 300, type: 'debit', categoryId: 'cat-12', merchant: 'Cafe', paymentMode: 'UPI', source: 'PhonePe', date: Date.now() };
  const [saved] = settleOne({ ...emptyData(), queue: [item] }, 'a', 'cat-01', people('3')).transactions;
  assert.deepEqual([saved.amount, saved.group_total, saved.group_people, saved.category_name], [100, 300, 3, 'Food & Drinks']);
});

test('editing recalculates from the full bill and removing the group restores it', () => {
  const start = addTransaction(emptyData(), { amount: '300', type: 'debit', merchant: 'Dinner', categoryId: 'cat-01', group: people('3') });
  const { id } = start.transactions[0];
  const edited = changeCategory(start, id, 'cat-01', people('4'));
  assert.equal(edited.transactions[0].amount, 75);
  const plain = changeCategory(edited, id, 'cat-01', null).transactions[0];
  assert.deepEqual([plain.amount, plain.group_total], [300, undefined]);
});
