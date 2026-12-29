import test from 'node:test';
import assert from 'node:assert/strict';
import { readPayment } from './messages.js';
import { ingest } from './queue.js';
import { emptyData } from './persistence.js';

const gpay = 'com.google.android.apps.nbu.paisa.user';
const sms = 'com.samsung.android.messaging';
const start = new Date(2026, 11, 20, 13, 0).getTime();

test('bank and payment app wording gives the right direction, amount and name', () => {
  const cases = [
    ['ICICI Bank Acct XX123 debited for Rs 240.00 on 12-Sep-26; SWIGGY credited. UPI:425612345678.', 'debit', 240, 'SWIGGY'],
    ['Dear UPI user A/C X1234 debited by 240.0 on date 12Sep26 trf to ZOMATO Refno 425612345678.', 'debit', 240, 'ZOMATO'],
    ['Sent Rs.50.00 From HDFC Bank A/C *1234 To RAVI STORES On 12/09/26 Ref 425612345678', 'debit', 50, 'RAVI STORES'],
    ['Your a/c XX12 is debited for INR 1,250.50 and credited to VPA cafe@okaxis. Avl Bal INR 9,000.00', 'debit', 1250.5, 'cafe@okaxis'],
    ['Google Pay. You paid ₹300 to Asha Verma', 'debit', 300, 'Asha Verma'],
    ['Rahul Kumar paid you ₹500.00', 'credit', 500, 'Rahul Kumar'],
    ['Your account XX12 is credited with Rs 45000 from ACME PAYROLL on 01-Dec-26', 'credit', 45000, 'ACME PAYROLL'],
    ['Refund of Rs 199 for your purchase has been credited to your card', 'credit', 199, null],
  ];
  for (const [text, type, amount, merchant] of cases) {
    const result = readPayment(text);
    assert.deepEqual([result?.type, result?.amount, result?.merchant], [type, amount, merchant], text);
  }
});

test('messages that are not completed payments are ignored', () => {
  for (const text of [
    '123456 is your OTP for a purchase of Rs 500', 'Payment of Rs 500 to Zomato failed', 'Rahul requested ₹500 from you',
    'Rs 499 will be debited on 5 Jan for Netflix', 'Your bill of Rs 900 is due on 5 Jan. Paid already? Ignore', 'Avl Bal INR 5,000',
  ]) assert.equal(readPayment(text), null, text);
});

test('payment app and bank alerts for one payment become one queue item', () => {
  const data = ingest(emptyData(), [
    { id: 'a', source: gpay, text: 'You paid ₹300 to Asha Verma', postedAt: start },
    { id: 'b', source: sms, text: 'A/C X1 debited by 300.0 trf to ASHA Refno 1', postedAt: start + 60000 },
  ], start + 120000);
  assert.equal(data.queue.length, 1);
  assert.equal(data.queue[0].merchant, 'Asha Verma');
});

test('two equal payments stay separate even with matching bank alerts', () => {
  const data = ingest(emptyData(), [
    { id: 'a', source: gpay, text: 'You paid ₹50 to Tea Stall', postedAt: start },
    { id: 'b', source: gpay, text: 'You paid ₹50 to Tea Stall', postedAt: start + 60000 },
    { id: 'c', source: sms, text: 'A/C X1 debited by 50.0 trf to TEA Refno 1', postedAt: start + 70000 },
    { id: 'd', source: sms, text: 'A/C X1 debited by 50.0 trf to TEA Refno 2', postedAt: start + 80000 },
  ], start + 120000);
  assert.equal(data.queue.length, 2);
});

test('several days of payments wait in order and are not added twice', () => {
  const day = 86400000;
  const captures = [2, 0, 1].map(offset => ({ id: `day-${offset}`, source: gpay, text: `You paid ₹${100 + offset} to Shop`, postedAt: start + offset * day }));
  const once = ingest(emptyData(), captures, start + 3 * day);
  const twice = ingest(once, captures, start + 3 * day);
  assert.deepEqual(twice.queue.map(item => item.amount), [100, 101, 102]);
});

test('a late bank alert does not requeue a payment that was already sorted', () => {
  const first = ingest(emptyData(), [{ id: 'a', source: gpay, text: 'You paid ₹300 to Asha', postedAt: start }], start);
  const later = ingest({ ...first, queue: [] }, [{ id: 'b', source: sms, text: 'Rs 300 debited, trf to ASHA', postedAt: start + 60000 }], start + 90000);
  assert.equal(later.queue.length, 0);
});
