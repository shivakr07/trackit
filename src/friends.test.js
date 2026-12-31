import test from 'node:test';
import assert from 'node:assert/strict';
import { addTransaction, editTransaction } from './actions.js';
import { monthSummary, validateBackup } from './domain.js';
import { askLater, friendBalances, knownFriends, markPaid, nextReminder, noteReminder, parseNames, reminderText } from './friends.js';
import { groupOf } from './group.js';
import { emptyData } from './persistence.js';
import { ingest } from './queue.js';
import { quickSettle } from './settle.js';
import { tracked } from './tracking.js';

const gpay = 'com.google.android.apps.nbu.paisa.user';
const day = 86400000;
const start = new Date(2026, 11, 10, 20).getTime();
const bill = (amount, merchant, names, extra = {}, date = start) => ({ amount: String(amount), type: 'debit', merchant, categoryId: 'cat-01', date, group: { mode: 'people', people: '', share: '', names, ...extra } });
const owed = data => friendBalances(data.transactions).map(({ name, owed: amount }) => [name, amount]);
const receive = (data, name, amount, time = start + day) => quickSettle(ingest(data, [{ id: `${name}${time}`, source: gpay, text: `${name} paid you \u20b9${amount}`, postedAt: time }], time));

test('names are enough to split a bill equally', () => {
  assert.deepEqual(parseNames(' Asha, ravi  k and ASHA & Meena,'), ['Asha', 'ravi k', 'Meena']);
  const data = addTransaction(emptyData(), bill(1200, 'Dinner', 'Asha, Ravi'));
  assert.deepEqual([data.transactions[0].amount, data.transactions[0].group_people], [400, 3]);
  assert.deepEqual(owed(data), [['Asha', 400], ['Ravi', 400]]);
  assert.equal(validateBackup(data), data);
  assert.throws(() => addTransaction(emptyData(), bill(1200, 'Dinner', 'Asha, Ravi', { people: '2' })), /more friends/);
});

test('a known share leaves the rest to the named friends', () => {
  assert.deepEqual(owed(addTransaction(emptyData(), bill(1000, 'Trip', 'Asha, Ravi', { mode: 'share', share: '400' }))), [['Asha', 300], ['Ravi', 300]]);
});

test('a payment from a friend clears their share and is not income', () => {
  let data = addTransaction(emptyData(), bill(1200, 'Dinner', 'Asha, Ravi'));
  data = receive(data, 'ASHA VERMA', 400);
  assert.deepEqual(owed(data), [['Ravi', 400]]);
  const { spending, income } = monthSummary(tracked(data).transactions, new Date(start));
  assert.deepEqual([spending, income], [400, 0]);
});

test('one payment can clear several bills', () => {
  let data = addTransaction(emptyData(), bill(800, 'Dinner', 'Asha'));
  data = addTransaction(data, bill(200, 'Taxi', 'Asha', {}, start + 1000));
  assert.deepEqual(owed(data), [['Asha', 500]]);
  assert.deepEqual(owed(receive(data, 'Asha', 500)), []);
});

test('other people sending money do not clear a friend', () => {
  const data = receive(addTransaction(emptyData(), bill(800, 'Dinner', 'Asha')), 'Ravi', 250);
  assert.deepEqual(owed(data), [['Asha', 400]]);
});

test('marking as paid survives a later edit', () => {
  let data = markPaid(addTransaction(emptyData(), bill(1200, 'Dinner', 'Asha, Ravi')), 'asha');
  const [item] = data.transactions;
  data = editTransaction(data, item.id, { type: 'debit', amount: '1500', merchant: 'Dinner', date: start, categoryId: 'cat-01', group: groupOf(item) });
  assert.deepEqual(owed(data), [['Ravi', 500]]);
  assert.deepEqual(knownFriends(data.transactions), ['Asha', 'Ravi']);
});

test('reminders are opt-in, never immediate, and at most weekly', () => {
  const data = addTransaction(emptyData(), bill(800, 'Dinner', 'Asha'));
  const on = { ...data, settings: { ...data.settings, friendReminders: 'on' } };
  assert.equal(nextReminder(data, start + 9 * day), null);
  assert.equal(nextReminder(on, start + 2 * day), null);
  assert.equal(nextReminder(on, start + 3 * day).name, 'Asha');
  for (const pause of [noteReminder, askLater]) {
    const waiting = pause(on, 'asha', start + 3 * day);
    assert.equal(nextReminder(waiting, start + 9 * day), null);
    assert.equal(nextReminder(waiting, start + 10 * day).name, 'Asha');
  }
});

test('the message is gentle and lists every bill', () => {
  let data = addTransaction(emptyData(), bill(800, 'Dinner', 'Asha'));
  const one = reminderText(friendBalances(data.transactions)[0]);
  assert.match(one, /Hi Asha![\s\S]*Dinner on 10 Dec[\s\S]*400[\s\S]*no hurry[\s\S]*automatically/);
  data = addTransaction(data, bill(200, 'Taxi', 'Asha'));
  assert.match(reminderText(friendBalances(data.transactions)[0]), /500:\n- (Dinner|Taxi)[\s\S]*\n- (Dinner|Taxi)/);
});
