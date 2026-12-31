import test from 'node:test';
import assert from 'node:assert/strict';
import { addTransaction, editTransaction, importMessage, removeTransaction } from './actions.js';
import { counted } from './counting.js';
import { monthSummary, validateBackup } from './domain.js';
import { readPayment } from './messages.js';
import { emptyData } from './persistence.js';
import { dailyAllowance, savePlan } from './plan.js';
import { ingest, resolveTwin } from './queue.js';
import { quickSettle, settleOne, splitQueue } from './settle.js';
import { paymentTime, tracked } from './tracking.js';

const gpay = 'com.google.android.apps.nbu.paisa.user';
const phonepe = 'com.phonepe.app';
const sms = 'com.google.android.apps.messaging';
const start = new Date(2026, 11, 22, 14).getTime();
const now = new Date(2026, 11, 22, 20);
let next = 0;
const alert = (source, text, minutes = 0) => ({ id: `c${next += 1}`, source, text, postedAt: start + minutes * 60000 });
const take = (alerts, data = emptyData()) => ingest(data, alerts, now.getTime());
const totals = data => { const { spending, income } = monthSummary(tracked(data).transactions, now); return [spending, income]; };

test('equal payments from two payment apps are both kept', () => {
  const { queue } = take([alert(gpay, 'You paid \u20b950 to Ravi'), alert(phonepe, 'Paid \u20b950 to Tea Stall', 5)]);
  assert.deepEqual(queue.map(item => [item.merchant, item.twin]), [['Ravi', undefined], ['Tea Stall', undefined]]);
});

test('each bank message joins the payment it belongs to', () => {
  const { queue, seen } = take([
    alert(gpay, 'You paid \u20b950 to Ravi'), alert(phonepe, 'Paid \u20b950 to Tea Stall', 2),
    alert(sms, 'A/C X1 debited by 50.0 trf to RAVI Refno 425612345671', 3), alert(sms, 'A/C X1 debited by 50.0 trf to TEA STALL Refno 425612345672', 4),
  ]);
  assert.equal(queue.length, 2);
  assert.deepEqual(seen.map(item => item.ref), ['425612345671', '425612345672']);
});

test('a late bank message is still the same payment when the name matches', () => {
  const { queue } = take([alert(gpay, 'You paid \u20b9300 to Asha Verma'), alert(sms, 'A/C X1 debited by 300.0 trf to ASHA Refno 1', 45)]);
  assert.equal(queue.length, 1);
});

test('a bank message repeated with the same reference counts once, a new reference counts again', () => {
  const text = ref => `A/C X1 debited by 300.0 trf to ASHA Refno ${ref}`;
  assert.equal(take([alert(sms, text('425612345678')), alert(sms, text('425612345678'), 200)]).queue.length, 1);
  assert.equal(take([alert(sms, text('425612345678')), alert(sms, text('425612345679'), 1)]).queue.length, 2);
});

test('when it is unclear the user decides, and nothing is counted until then', () => {
  const data = take([alert(gpay, 'You paid \u20b9300 to Asha'), alert(sms, 'Rs 300 debited from A/c XX12', 45)]);
  const [first, second] = data.queue;
  assert.deepEqual([first.twin, second.twin.name], [undefined, 'Asha']);
  assert.equal(counted(data).transactions.length, 1);
  const one = resolveTwin(data, second.id, true);
  assert.deepEqual([one.queue.length, one.seen.length, one.seen[0].sources.length], [1, 1, 2]);
  const two = resolveTwin(data, second.id, false);
  assert.deepEqual([two.queue.length, two.queue[1].twin], [2, undefined]);
  assert.equal(validateBackup(two), two);
});

test('a payment typed in by hand is not silently added again', () => {
  let data = addTransaction(emptyData(), { amount: '120', type: 'debit', merchant: 'Lunch', categoryId: 'cat-01', date: start });
  data = take([alert(gpay, 'You paid \u20b9120 to Cafe', 30), alert(sms, 'A/C X1 debited by 120.0 trf to CAFE Refno 425612345678', 31)], data);
  assert.deepEqual([data.queue.length, data.queue[0].twin.name], [1, 'Lunch']);
  data = resolveTwin(data, data.queue[0].id, true);
  assert.equal(data.queue.length, 0);
  assert.equal(take([alert(gpay, 'You paid \u20b9120 to Cafe', 90)], data).queue[0].twin?.manual, undefined);
});

test('loan and prize alerts are skipped', () => {
  for (const text of ['Rs 8500 debited from A/c XX12 towards LOAN EMI', 'You won Rs 500! Amount credited', 'Lottery prize of Rs 50000 credited', 'Convert your purchase of Rs 5000 into EMI']) assert.equal(readPayment(text), null, text);
  assert.throws(() => importMessage(emptyData(), 'Rs 8500 debited towards LOAN EMI'), /add real ones yourself/);
});

test('card bills and own transfers are not spending or income', () => {
  assert.equal(readPayment('Rs 12000 paid towards your credit card XX99 on 05-Dec-26').hint, 'own');
  for (const text of ['Rs 799 spent on your Credit Card XX99 at AMAZON', 'Rs 799 debited on your credit card XX99 at AMAZON', 'Rs 799 paid to Amazon using credit card']) assert.equal(readPayment(text).hint, undefined, text);
  assert.equal(readPayment('Payment of Rs 12,000 has been received on your credit card XX99'), null);
  assert.equal(readPayment('We have received your payment of Rs 499. Thank you'), null);
  assert.equal(readPayment('Payment of Rs 500 received from Rahul').type, 'credit');
  const data = take([
    alert(sms, 'Rs 12000 paid towards your credit card XX99 on 05-Dec-26'),
    alert(sms, 'Rs 5000 debited from A/c XX12. IMPS Ref No 425612345678', 5), alert(sms, 'Rs 5000 credited to A/c XX34. IMPS Ref No 425612345678', 6),
    alert(gpay, 'You paid \u20b9100 to Ravi', 9),
  ]);
  assert.deepEqual(totals(quickSettle(data)), [100, 0]);
  assert.deepEqual(totals(splitQueue(data, [{ categoryId: 'cat-01', percent: 100 }])), [100, 0]);
});

test('a friend paying back a share is not income', () => {
  let data = take([alert(gpay, 'You paid \u20b91200 to Dinner Place')]);
  data = settleOne(data, data.queue[0].id, 'cat-01', { mode: 'people', people: '3', share: '' });
  data = take([alert(gpay, 'Asha paid you \u20b9400', 60)], data);
  assert.deepEqual([data.queue[0].categoryId, data.queue[0].forId], ['cat-14', data.transactions[0].id]);
  assert.deepEqual(totals(quickSettle(data)), [400, 0]);
});

test('money back for an ordinary payment lowers that spending', () => {
  let data = quickSettle(take([alert(gpay, 'You paid \u20b91200 to Dinner Place')]));
  const { id } = data.transactions[0];
  data = take([alert(gpay, 'Asha paid you \u20b9400', 60)], data);
  assert.equal(data.queue[0].categoryId, 'cat-11');
  data = settleOne(data, data.queue[0].id, 'cat-14', null, id);
  assert.deepEqual(totals(data), [800, 0]);
  assert.deepEqual(totals(removeTransaction(data, data.transactions[0].id)), [1200, 0]);
});

test('a payment sent back later cancels the spending', () => {
  let data = quickSettle(take([alert(sms, 'Rs 300 debited from A/c XX12 trf to SHOP. UPI Ref 425612345678')]));
  data = take([alert(sms, 'Rs 300 reversed and credited to A/c XX12. UPI Ref 425612345678', 90)], data);
  assert.deepEqual(totals(quickSettle(data)), [0, 0]);
});

test('unsorted payments already lower what is free today', () => {
  const plan = savePlan(emptyData(), { displayName: 'A', salary: '31000', bills: '0', savings: [] }, now);
  const waiting = take([alert(gpay, 'You paid \u20b9900 to Shop')], plan);
  assert.equal(dailyAllowance(waiting, now).left, dailyAllowance(quickSettle(waiting), now).left);
  assert.equal(dailyAllowance(counted(waiting), now).left, dailyAllowance(waiting, now).left);
});

test('amount, name, date and type can be corrected', () => {
  let data = addTransaction(emptyData(), { amount: '900', type: 'debit', merchant: 'Diner', categoryId: 'cat-01', date: start, group: { mode: 'people', people: '3', share: '' } });
  const { id } = data.transactions[0];
  const yesterday = paymentTime('21/12/2026', start, now.getTime());
  data = editTransaction(data, id, { type: 'debit', amount: '1,200', merchant: 'Dinner', date: yesterday, categoryId: 'cat-04', group: { mode: 'people', people: '3', share: '' } });
  const [item] = data.transactions;
  assert.deepEqual([item.amount, item.group_total, item.merchant_name, item.category_name], [400, 1200, 'Dinner', 'Shopping']);
  assert.deepEqual([new Date(item.transaction_date).getDate(), new Date(item.transaction_date).getHours()], [21, 14]);
  const [income] = editTransaction(data, id, { type: 'credit', amount: '1200', merchant: 'Dinner', date: yesterday, categoryId: 'cat-11' }).transactions;
  assert.deepEqual([income.amount, income.type, income.group_total, income.bucket_id], [1200, 'credit', undefined, null]);
  assert.throws(() => editTransaction(data, id, { ...item, type: 'debit', amount: '0', merchant: '', date: start, categoryId: 'cat-01' }), /amount/);
  assert.throws(() => paymentTime('23/12/2026', start, now.getTime()), /future/);
});

test('a pasted bank message that was already read is not added twice', () => {
  const text = 'A/C X1 debited by 300.0 trf to ASHA Refno 425612345678';
  assert.throws(() => importMessage(take([alert(sms, text)]), `${text} `), /already/);
  assert.equal(take([alert(sms, text)], importMessage(emptyData(), text)).queue.length, 0);
});
