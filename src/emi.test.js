import test from 'node:test';
import assert from 'node:assert/strict';
import { createTransaction, validateBackup } from './domain.js';
import { activeLoans, dueDate, dueSoon, emiTotal, loanFor, monthlyPayment, removeLoan, saveLoan, yearlyRate } from './emi.js';
import { checkEmi, costOf, emiQuestion } from './emiCheck.js';
import { familyNeedsCheck, familyText, saveFamilyItem } from './family.js';
import { paymentDetails } from './help.js';
import { emptyData } from './persistence.js';
import { dailyAllowance, planAmounts, savePlan } from './plan.js';
import { buildPrompt } from './prompt.js';
import { ingest } from './queue.js';
import { quickSettle } from './settle.js';

const at = (day, month = 11, year = 2026, hour = 0) => new Date(year, month, day, hour).getTime();
const now = new Date(2026, 11, 10, 10);
const plan = (extra = {}) => savePlan(emptyData(), { displayName: 'Asha', salary: '60000', bills: '20000', savings: [{ name: 'Trip', amount: '10000' }], ...extra }, now);
const phone = { name: 'Phone', amount: '2000', months: '3', firstDue: at(15), inBills: false };
const offer = { name: 'Phone', price: '30000', down: '', mode: 'emi', emi: '2750', rate: '', months: '12', fees: '', need: 'yes', lasts: 'yes', backup: 'yes' };

test('EMI amounts match examples published by banks', () => {
  assert.equal(Math.round(monthlyPayment(500000, 10, 60)), 10624);
  assert.equal(Math.round(monthlyPayment(2500000, 10.75, 60)), 54045);
  assert.equal(monthlyPayment(12000, 0, 12), 1000);
  assert.equal(yearlyRate(500000, monthlyPayment(500000, 10, 60), 60), 10);
  assert.equal(Math.round(loanFor(monthlyPayment(500000, 10, 60), 10, 60)), 500000);
});

test('an EMI is taken out of free money while it runs, and only then', () => {
  const free = (data, date) => planAmounts(data, date).fun;
  const data = saveLoan(plan(), phone, now);
  assert.deepEqual([free(plan(), now), free(data, now), free(data, new Date(2027, 1, 20)), free(data, new Date(2027, 2, 1))], [30000, 28000, 28000, 30000]);
  assert.ok(dailyAllowance(data, now).allowance < dailyAllowance(plan(), now).allowance);
  assert.equal(dailyAllowance(data, now).emis, 2000);
  assert.equal(free(saveLoan(plan(), { ...phone, inBills: true }, now), now), 30000);
  assert.equal(free(removeLoan(data, data.loans[0].id), now), 30000);
  assert.equal(validateBackup(data), data);
});

test('paying the EMI does not take it out twice', () => {
  const data = saveLoan(plan({ bills: '0' }), phone, now);
  const later = new Date(2026, 11, 16, 10);
  const paid = quickSettle(ingest(data, [{ id: 'a', source: 'com.google.android.apps.messaging', text: 'Rs 2000 debited from A/c XX12 towards BAJAJ FINANCE', postedAt: at(15, 11, 2026, 9) }], later.getTime()));
  assert.equal(paid.transactions[0].category_name, 'Home & Bills');
  assert.equal(dailyAllowance(paid, later).left, dailyAllowance(data, later).left);
});

test('due dates handle short months and count down', () => {
  assert.equal(dueDate({ firstDue: at(31, 0, 2027) }, 1), at(28, 1, 2027));
  const data = saveLoan(plan(), phone, now);
  assert.deepEqual([activeLoans(data, new Date(2026, 11, 15, 9))[0].left, activeLoans(data, new Date(2026, 11, 16))[0].left, activeLoans(data, new Date(2027, 2, 1)).length], [3, 2, 0]);
  assert.deepEqual([dueSoon(data, new Date(2026, 11, 11)).length, dueSoon(data, new Date(2026, 11, 12)).length], [0, 1]);
  assert.throws(() => saveLoan(plan(), { ...phone, firstDue: at(9) }, now), /today or later/);
  assert.throws(() => saveLoan(plan(), { ...phone, months: '2.5' }, now), /months/);
});

test('the check shows the extra cost and how the month changes', () => {
  const result = checkEmi(plan(), offer, now);
  assert.deepEqual([result.extra, result.share, result.daily], [3000, { before: 0, after: 5 }, { before: 1000, after: 908 }]);
  assert.ok(result.rate > 17 && result.rate < 19);
  assert.deepEqual([result.verdict, result.checks.filter(check => !check.pass).length, result.saveMonths], ['think', 1, 11]);
  assert.equal(checkEmi(plan(), { ...offer, emi: '2500' }, now).verdict, 'good');
});

test('an EMI that does not fit is a clear no, with other choices', () => {
  const result = checkEmi(plan(), { ...offer, price: '300000', emi: '27500', backup: 'no' }, now);
  assert.equal(result.verdict, 'wait');
  assert.ok(result.payMore.now > 150000 && result.payMore.emi === 10000);
  assert.equal(result.emergency, 60000);
  assert.equal(checkEmi(plan(), { ...offer, need: 'no', lasts: 'no' }, now).verdict, 'wait');
  const busy = saveLoan(plan(), { ...phone, amount: '9000' }, now);
  assert.equal(checkEmi(busy, { ...offer, price: '100000', emi: '9500' }, now).waitFor.name, 'Phone');
  assert.equal(emiTotal(busy, now), 9000);
  const starting = saveLoan(plan(), { ...phone, amount: '9000', firstDue: at(5, 0, 2027) }, now);
  assert.equal(checkEmi(starting, offer, now).daily.before, 700);
});

test('hidden fees count, and impossible offers are rejected', () => {
  const free = costOf({ ...offer, emi: '2500' });
  assert.deepEqual([free.extra, free.rate], [0, 0]);
  const fees = costOf({ ...offer, emi: '2500', fees: '900' });
  assert.ok(fees.extra === 900 && fees.rate > 5);
  assert.equal(costOf({ ...offer, price: '500000', mode: 'rate', rate: '10', months: '60' }).emi, 10623.52);
  for (const bad of [{ emi: '1000' }, { down: '30000' }, { months: '0' }, { mode: 'rate', rate: '' }, { price: '' }]) assert.throws(() => costOf({ ...offer, ...bad }));
  assert.equal(checkEmi(emptyData(), offer, now).verdict, null);
});

test('AI gets the EMI situation, but never the family list or hidden names', () => {
  let data = saveLoan(plan(), { ...phone, name: 'Bike from Raj Motors' }, now);
  data = saveFamilyItem(data, { kind: 'bank', name: 'SBI', last4: '1234', nominee: 'no', place: 'Blue file' });
  const text = buildPrompt(data, emiQuestion(checkEmi(data, offer, now)), false, now);
  assert.match(text, /3,000 more than paying today[\s\S]*"monthly":2000,"monthsLeft":3/);
  for (const secret of ['Raj Motors', 'SBI', '1234', 'Blue file']) assert.ok(!text.includes(secret), secret);
  assert.equal(validateBackup(data), data);
});

test('the family list refuses full numbers and passwords', () => {
  const item = { kind: 'bank', name: 'SBI', last4: '1234', nominee: 'no', place: 'Blue file' };
  const data = saveFamilyItem(emptyData(), item, 0);
  assert.match(familyText(data.family), /Bank account: SBI, ending 1234\. No nominee yet\. Papers: Blue file\./);
  for (const bad of [{ last4: '12345' }, { name: 'SBI 1234 5678 9012' }, { place: 'PIN is 4321' }, { name: '' }]) assert.throws(() => saveFamilyItem(emptyData(), { ...item, ...bad }));
  assert.deepEqual([familyNeedsCheck(data, 364 * 86400000), familyNeedsCheck(data, 365 * 86400000), familyNeedsCheck(emptyData())], [false, true, false]);
});

test('fraud details include the bank reference and the full bill', () => {
  const data = quickSettle(ingest(emptyData(), [{ id: 'a', source: 'com.google.android.apps.messaging', text: 'Rs 5000 debited trf to SHOP. UPI Ref 425612345678', postedAt: at(9) }], now.getTime()));
  const details = Object.fromEntries(paymentDetails(data, data.transactions[0]));
  assert.deepEqual([details['UPI reference'], details['Paid from']], ['425612345678', 'Bank message']);
  assert.match(Object.fromEntries(paymentDetails(data, createTransaction({ amount: 5, type: 'debit', merchant: 'A' })))['UPI reference'], /Find it/);
});
