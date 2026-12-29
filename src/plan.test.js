import test from 'node:test';
import assert from 'node:assert/strict';
import { createTransaction, validateBackup } from './domain.js';
import { emptyData } from './persistence.js';
import { dailyAllowance, planAmounts, savePlan } from './plan.js';

const now = new Date(2026, 11, 22, 10);
const form = { displayName: 'Shiva', salary: '50000', bills: '20000', savings: [{ name: 'Watch', amount: '10000' }, { name: '', amount: '' }] };
const spend = (amount, categoryId, day) => createTransaction({ amount, type: 'debit', merchant: 'Shop', categoryId, date: new Date(2026, 11, day, 9).getTime() });

test('salary minus savings, bills and past spending is spread over the days left', () => {
  const data = { ...savePlan(emptyData(), form, now), transactions: [spend(10000, 'cat-04', 5), spend(300, 'cat-01', 22), spend(5000, 'cat-05', 3)] };
  const result = dailyAllowance(data, now);
  assert.deepEqual([result.daysLeft, result.allowance, result.spentToday, result.left], [10, 1000, 300, 700]);
});

test('bills above the plan reduce what is free to spend', () => {
  const data = { ...savePlan(emptyData(), form, now), transactions: [spend(25000, 'cat-05', 3)] };
  assert.equal(dailyAllowance(data, now).allowance, 1500);
});

test('overspending gives zero and reports the shortfall', () => {
  const data = { ...savePlan(emptyData(), form, now), transactions: [spend(21000, 'cat-04', 5)] };
  const result = dailyAllowance(data, now);
  assert.deepEqual([result.allowance, result.left, result.short], [0, 0, 1000]);
});

test('active goal savings are set aside and an impossible plan is rejected', () => {
  const goal = { id: 'g', name: 'Trip', target_amount: 9000, saved_amount: 0, monthly_amount: 3000, status: 'active' };
  const data = savePlan({ ...emptyData(), goals: [goal] }, form, now);
  assert.equal(planAmounts(data).fun, 17000);
  assert.equal(planAmounts({ ...data, goals: [{ ...goal, status: 'paused' }] }).fun, 20000);
  assert.throws(() => savePlan(data, { ...form, bills: '45000' }, now), /more than your salary/);
  assert.throws(() => savePlan(data, { ...form, savings: [{ name: '', amount: '500' }] }, now), /what each saving is for/);
});

test('there is no daily amount without a salary, and saved plans pass backup checks', () => {
  assert.equal(dailyAllowance(emptyData(), now), null);
  const data = savePlan(emptyData(), form, now);
  assert.equal(validateBackup(data), data);
  assert.throws(() => validateBackup({ ...data, settings: { ...data.settings, savings: [{ name: 'Watch', amount: -5 }] } }));
});
