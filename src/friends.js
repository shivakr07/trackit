import { moneyBack, money } from './domain.js';

const day = 24 * 60 * 60 * 1000;
const waitBeforeAsking = 3 * day;
const waitBetweenReminders = 7 * day;
const cents = value => Math.round(value * 100);
const sum = values => values.reduce((total, value) => total + value, 0);

export const friendKey = name => String(name).trim().toLowerCase().replace(/\s+/g, ' ');

export function parseNames(text) {
  const names = new Map();
  for (const part of String(text ?? '').split(/[,\n&]|\sand\s/i)) {
    const name = part.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (name && !names.has(friendKey(name))) names.set(friendKey(name), name);
  }
  return [...names.values()];
}

// "Asha" matches the "ASHA VERMA" shown by a payment app.
const isFrom = (friend, payer) => String(payer ?? '').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).includes(friendKey(friend).split(' ')[0]);

export function friendBalances(transactions) {
  const credits = transactions.filter(item => item.type === 'credit' && item.category_id === moneyBack);
  const bills = [];
  const expenses = transactions.filter(item => item.type === 'debit' && item.group_friends).sort((first, second) => first.transaction_date - second.transaction_date);
  for (const item of expenses) {
    const entries = item.group_friends.map(({ name, amount, paid }) => ({ key: friendKey(name), name, id: item.id, title: item.merchant_name, date: item.transaction_date, left: paid ? 0 : cents(amount) }));
    for (const credit of credits.filter(({ for_id }) => for_id === item.id)) {
      const named = entries.filter(entry => isFrom(entry.name, credit.merchant_name));
      const open = entries.filter(entry => entry.left > 0);
      const target = named.length === 1 ? named[0] : !named.length && open.length === 1 ? open[0] : null;
      if (target) target.left = Math.max(0, target.left - cents(credit.amount));
    }
    bills.push(...entries);
  }
  // Money back that isn't tied to one bill clears that friend's oldest bills first.
  for (const credit of credits.filter(({ for_id }) => !for_id)) {
    const theirs = bills.filter(bill => bill.date <= credit.transaction_date && isFrom(bill.name, credit.merchant_name));
    if (new Set(theirs.map(({ key }) => key)).size !== 1) continue;
    let amount = cents(credit.amount);
    for (const bill of theirs) {
      const part = Math.min(amount, bill.left);
      bill.left -= part;
      amount -= part;
    }
  }
  const people = new Map();
  for (const { key, name, left, ...bill } of bills) {
    if (left <= 0) continue;
    if (!people.has(key)) people.set(key, { key, name, bills: [] });
    people.get(key).bills.push({ ...bill, amount: left / 100 });
  }
  return [...people.values()].map(person => ({ ...person, owed: sum(person.bills.map(bill => cents(bill.amount))) / 100 })).sort((first, second) => second.owed - first.owed);
}

export function matchRepayment(data, { amount, date, merchant }) {
  const people = friendBalances(data.transactions).filter(person => isFrom(person.name, merchant));
  if (people.length !== 1) return null;
  const bills = people[0].bills.filter(bill => bill.date <= date);
  const bill = bills.find(item => item.amount === amount);
  if (bill) return { categoryId: moneyBack, forId: bill.id };
  return bills.length && sum(bills.map(item => cents(item.amount))) === cents(amount) ? { categoryId: moneyBack } : null;
}

export const knownFriends = transactions => parseNames([...transactions].sort((first, second) => second.transaction_date - first.transaction_date).flatMap(item => (item.group_friends || []).map(({ name }) => name)).join(','));

export const markPaid = (data, key) => ({
  ...data, transactions: data.transactions.map(item => item.group_friends?.some(friend => friendKey(friend.name) === key)
    ? { ...item, group_friends: item.group_friends.map(friend => friendKey(friend.name) === key ? { ...friend, paid: true } : friend) } : item),
});

const note = field => (data, key, now = Date.now()) => ({ ...data, settings: { ...data.settings, [field]: { ...data.settings[field], [key]: now } } });
export const noteReminder = note('reminded');
export const askLater = note('remindLater');

// Waits a few days after the bill, and at least a week between nudges.
export function nextReminder(data, now = Date.now()) {
  const { friendReminders, reminded = {}, remindLater = {} } = data.settings;
  if (friendReminders !== 'on') return null;
  return friendBalances(data.transactions).find(({ key, bills }) => bills[0].date <= now - waitBeforeAsking
    && Math.max(reminded[key] || 0, remindLater[key] || 0) <= now - waitBetweenReminders) || null;
}

const billText = ({ title, date }) => `${title === 'Payment' ? 'a shared bill' : title} on ${new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;

export function reminderText({ name, owed, bills }) {
  const share = bills.length === 1
    ? `Your share of ${billText(bills[0])} is ${money(owed)}.`
    : `Your share of our bills is ${money(owed)}:\n${bills.map(bill => `- ${billText(bill)}: ${money(bill.amount)}`).join('\n')}`;
  return `Hi ${name}! A small note from Trackit, the app I use to keep track of shared bills.\n\n${share}\n\nThere's no hurry at all, whenever it suits you is fine.\n\nThe app wrote this automatically, so please don't mind it. If you've already paid, just ignore it. Thank you!`;
}
