import test from 'node:test';
import assert from 'node:assert/strict';
import { addTransaction, changeCategory, importMessage } from './actions.js';
import { addCategory, createCategory, learnedCategory, removeCategory } from './categories.js';
import { createTransaction, validateBackup } from './domain.js';
import { barsOf, plannedFor, rangeOf, rangeTitle, spentFor } from './periods.js';
import { emptyData, readSaved } from './persistence.js';
import { dailyAllowance, fromMonthly, planAmounts, savePlan, spendingLevel, toMonthly } from './plan.js';
import { buildPrompt } from './prompt.js';
import { ingest } from './queue.js';
import { quickSettle, settleOne, splitQueue } from './settle.js';
import { erase, parseDay, setStart, startOptions, tracked } from './tracking.js';

const gpay = 'com.google.android.apps.nbu.paisa.user';
const at = (day, hour = 12, month = 11, year = 2026) => new Date(year, month, day, hour).getTime();
const paid = (id, name, day, amount = 100) => ({ id, source: gpay, text: `You paid \u20b9${amount} to ${name}`, postedAt: at(day) });
const spend = (amount, categoryId, time) => createTransaction({ amount, type: 'debit', merchant: 'Shop', categoryId, date: time });
const form = { displayName: 'Asha', salary: '62000', bills: '20000', savings: [{ name: 'Trip', amount: '11000' }] };

test('paying the same person again suggests the category chosen last time', () => {
  let data = ingest(emptyData(), [paid('a', 'Asha Verma', 10)], at(10));
  assert.equal(data.queue[0].categoryId, 'cat-12');
  data = settleOne(data, data.queue[0].id, 'cat-01');
  data = ingest(data, [paid('b', 'ASHA  VERMA', 11, 80), paid('c', 'Someone else', 11, 70)], at(11));
  assert.deepEqual(data.queue.map(item => item.categoryId), ['cat-01', 'cat-12']);
});

test('sorting one payment updates others waiting for the same person', () => {
  let data = ingest(emptyData(), [paid('a', 'Ravi', 10), paid('b', 'Ravi', 11, 50)], at(11));
  data = settleOne(data, data.queue[0].id, 'cat-03');
  assert.equal(data.queue[0].categoryId, 'cat-03');
});

test('the usual category wins, a tie goes to the latest, and Other teaches nothing', () => {
  const pay = (categoryId, day) => createTransaction({ amount: 10, type: 'debit', merchant: 'Ravi', categoryId, date: at(day) });
  const learn = transactions => learnedCategory({ ...emptyData(), transactions }, 'ravi', 'debit')?.id;
  assert.equal(learn([pay('cat-01', 1), pay('cat-01', 2), pay('cat-04', 3)]), 'cat-01');
  assert.equal(learn([pay('cat-01', 1), pay('cat-04', 3)]), 'cat-04');
  assert.equal(learn([pay('cat-01', 1), pay('cat-12', 2), pay('cat-12', 3)]), 'cat-01');
  assert.equal(learnedCategory({ ...emptyData(), transactions: [{ ...pay('cat-01', 1), merchant_name: 'Payment' }] }, 'Payment', 'debit'), null);
});

test('splitting a total does not teach a category until the user corrects it', () => {
  let data = splitQueue(ingest(emptyData(), [paid('a', 'Ravi', 10)], at(10)), [{ categoryId: 'cat-09', percent: 100 }]);
  assert.equal(learnedCategory(data, 'Ravi', 'debit'), null);
  data = changeCategory(data, data.transactions[0].id, 'cat-01');
  assert.equal(learnedCategory(data, 'Ravi', 'debit').id, 'cat-01');
});

test('own categories can be used everywhere and survive a save', () => {
  const pets = createCategory(emptyData(), { name: ' Pets ', icon: 'paw-outline', essential: true });
  let data = addCategory(emptyData(), pets);
  data = addTransaction(data, { amount: 500, type: 'debit', merchant: 'Vet', categoryId: pets.id });
  assert.deepEqual([data.transactions[0].category_name, data.transactions[0].bucket_id], ['Pets', 'essentials']);
  data = ingest(data, [paid('a', 'Vet', 10)], at(10));
  assert.equal(data.queue[0].categoryId, pets.id);
  assert.deepEqual(readSaved(JSON.parse(JSON.stringify(data))), data);
  assert.equal(quickSettle(data).transactions[0].category_name, 'Pets');
  assert.equal(importMessage(data, 'Sent Rs.50.00 From HDFC Bank A/C *1234 To VET On 12/09/26 Ref 1').transactions[0].category_id, pets.id);
  assert.throws(() => createCategory(data, { name: 'pets', icon: 'paw-outline', essential: false }), /already/);
  assert.throws(() => createCategory(data, { name: ' ', icon: 'paw-outline', essential: false }), /name/);
});

test('deleting an own category keeps its payments and clears its suggestions', () => {
  const pets = createCategory(emptyData(), { name: 'Pets', icon: 'paw-outline', essential: false });
  let data = addTransaction(addCategory(emptyData(), pets), { amount: 500, type: 'debit', merchant: 'Vet', categoryId: pets.id });
  data = removeCategory(ingest(data, [paid('a', 'Vet', 10)], at(10)), pets.id);
  assert.equal(data.queue[0].categoryId, 'cat-12');
  assert.equal(data.transactions[0].category_name, 'Pets');
  assert.equal(validateBackup(data), data);
  assert.equal(changeCategory(data, data.transactions[0].id, pets.id).transactions[0].category_name, 'Pets');
});

test('a start date hides earlier payments without deleting them', () => {
  const start = at(1, 0, 0, 2027);
  let data = { ...emptyData(), transactions: [spend(100, 'cat-01', at(20)), spend(50, 'cat-01', at(2, 9, 0, 2027))] };
  data = setStart(ingest(data, [paid('a', 'Ravi', 21)], at(21)), start);
  assert.deepEqual([data.transactions.length, tracked(data).transactions.length, data.queue.length], [2, 1, 0]);
  assert.equal(ingest(data, [paid('b', 'Ravi', 30)], at(30)).queue.length, 0);
  assert.equal(validateBackup(data), data);
  const undone = setStart(data, null);
  assert.deepEqual([tracked(undone).transactions.length, 'startDate' in undone.settings], [2, false]);
});

test('starting part-way through a month frees up only the days that are left', () => {
  const now = new Date(2026, 11, 17, 10);
  const plan = savePlan(emptyData(), form, now);
  const data = setStart(plan, at(17, 0));
  const daily = dailyAllowance(data, now);
  assert.deepEqual([daily.beforeStart, daily.allowance], [16000, 1000]);
  assert.equal(spendingLevel(daily, now), 1);
  assert.equal(dailyAllowance(setStart(plan, at(1, 0, 0, 2027)), now), null);
});

test('start choices and typed dates are real local days', () => {
  const options = Object.fromEntries(startOptions(new Date(2026, 11, 31, 15)));
  assert.deepEqual([options.Today, options['Next month'], options['This year'], 'Next year' in options], [at(31, 0), at(1, 0, 0, 2027), at(1, 0, 0), false]);
  assert.equal(parseDay('05/01/2027'), at(5, 0, 0, 2027));
  for (const text of ['31/02/2027', '2027-01-05', '', '1/13/2027']) assert.throws(() => parseDay(text), /DD\/MM\/YYYY/);
});

test('resetting removes payments or everything, but never re-reads old alerts', () => {
  const capture = paid('a', 'Ravi', 10);
  let data = quickSettle(ingest(savePlan(emptyData(), form), [capture], at(10)));
  data = { ...data, settings: { ...data.settings, theme: 'dark' } };
  const payments = erase(data, false);
  assert.deepEqual([payments.transactions.length, payments.settings.monthlyIncome], [0, 62000]);
  const all = erase(data, true);
  assert.deepEqual([all.transactions.length, all.settings.monthlyIncome, all.settings.theme], [0, 0, 'dark']);
  assert.equal(ingest(all, [capture], at(10)).queue.length, 0);
  assert.equal(validateBackup(all), all);
});

test('week, month and year ranges start and end on the right days', () => {
  const now = new Date(2026, 11, 31, 15);
  const days = (period, offset) => { const { start, end } = rangeOf(period, offset, now); return [start.getTime(), end.getTime()]; };
  assert.deepEqual(days('1W', 0), [at(28, 0), at(4, 0, 0, 2027)]);
  assert.deepEqual(days('1W', -1), [at(21, 0), at(28, 0)]);
  assert.deepEqual(days('2W', 0), [at(21, 0), at(4, 0, 0, 2027)]);
  assert.deepEqual(days('2W', -1), [at(7, 0), at(21, 0)]);
  assert.deepEqual(days('1M', 0), [at(1, 0), at(1, 0, 0, 2027)]);
  assert.deepEqual(days('3M', 0), [at(1, 0, 9), at(1, 0, 0, 2027)]);
  assert.deepEqual(days('3M', -1), [at(1, 0, 6), at(1, 0, 9)]);
  assert.deepEqual(days('6M', 0), [at(1, 0, 6), at(1, 0, 0, 2027)]);
  assert.deepEqual(days('1Y', 0), [at(1, 0, 0), at(1, 0, 0, 2027)]);
  assert.deepEqual([rangeTitle(rangeOf('1Y', 0, now)), rangeTitle(rangeOf('1M', 0, now))], ['2026', 'December 2026']);
  const sunday = rangeOf('1W', 0, new Date(2026, 11, 27));
  assert.equal(sunday.start.getTime(), at(21, 0));
});

test('charts use days for short periods and months for long ones', () => {
  const now = new Date(2026, 11, 31);
  const rows = [spend(100, 'cat-01', at(28)), spend(40, 'cat-01', at(5, 9, 10))];
  assert.deepEqual(['1W', '2W', '1M', '3M', '6M', '1Y'].map(period => barsOf(rows, rangeOf(period, 0, now)).length), [7, 14, 31, 3, 6, 12]);
  assert.deepEqual(barsOf(rows, rangeOf('3M', 0, now)).map(bar => bar.amount), [0, 40, 100]);
});

test('the plan scales with the period and with a late start', () => {
  const now = new Date(2026, 11, 31);
  const data = savePlan(emptyData(), form, now);
  const fun = (period, from = data) => plannedFor(from, 'fun', rangeOf(period, 0, now), now);
  assert.deepEqual([fun('1W'), fun('1M'), fun('3M'), fun('1Y')], [7154, 31000, 93000, 372000]);
  assert.equal(fun('1Y', setStart(data, at(1, 0))), 31000);
  assert.equal(spentFor({ ...data, transactions: [spend(10, 'cat-01', at(2)), spend(99, 'cat-05', at(2))] }, 'fun', rangeOf('1M', 0, now)), 10);
});

test('weekly and yearly plans come back as they were typed', () => {
  for (const [period, amount] of [['week', 5000], ['week', 12345], ['year', 100000], ['year', 999999], ['month', 1234.5]]) assert.equal(fromMonthly(toMonthly(amount, period), period), amount);
  const data = savePlan(emptyData(), { ...form, period: 'year', salary: '1200000', bills: '600000', savings: [] });
  assert.deepEqual([planAmounts(data).salary, planAmounts(data).fun, data.settings.planPeriod], [100000, 50000, 'year']);
});

test('the AI summary covers the chosen period', () => {
  const now = new Date(2026, 11, 31);
  const text = buildPrompt({ ...emptyData(), transactions: [spend(40, 'cat-01', at(5, 9, 7))] }, 'Hi', false, now, rangeOf('6M', 0, now));
  const shared = JSON.parse(text.slice(text.indexOf('{')));
  assert.deepEqual([shared.selectedPeriod.from, shared.selectedPeriod.spending, shared.months.length], ['2026-07-01', 40, 6]);
});
