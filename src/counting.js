import { allCategories, isNeutral, moneyBack, withCategory } from './domain.js';

const lookBack = 60 * 24 * 60 * 60 * 1000;
const cents = value => Math.round(value * 100);

function returnedByExpense(transactions) {
  const totals = new Map();
  for (const item of transactions) if (item.for_id && item.type === 'credit') totals.set(item.for_id, (totals.get(item.for_id) || 0) + cents(item.amount));
  return totals;
}

// Money back first covers what others owed on a group bill, and only the rest lowers my own spending.
export function applyReturns(transactions) {
  const returned = returnedByExpense(transactions);
  if (!returned.size) return transactions;
  return transactions.map(item => {
    const back = item.type === 'debit' && returned.get(item.id);
    if (!back) return item;
    const others = item.group_total ? cents(item.group_total) - cents(item.amount) : 0;
    return { ...item, amount: Math.max(0, cents(item.amount) - Math.max(0, back - others)) / 100, returned: back / 100 };
  });
}

// Adds unsorted payments under their suggested category, except ones that may be duplicates.
export function counted(data) {
  if (!data.queue.length) return data;
  const available = allCategories(data);
  const waiting = data.queue.filter(item => !item.twin).map(item => withCategory({
    id: item.id, amount: item.amount, type: item.type, merchant_name: item.merchant || 'Payment', transaction_date: item.date,
  }, available.find(category => category.id === item.categoryId) || available[available.length - 1]));
  return { ...data, transactions: [...waiting, ...data.transactions], queue: [] };
}

// Expenses this money could be for, unpaid group bills first.
export function returnOptions(data, { amount, date }) {
  const returned = returnedByExpense(data.transactions);
  const owed = item => item.group_total ? cents(item.group_total) - cents(item.amount) - (returned.get(item.id) || 0) : 0;
  return data.transactions
    .filter(item => item.type === 'debit' && !isNeutral(item) && item.transaction_date <= date && item.transaction_date >= date - lookBack && cents(item.group_total ?? item.amount) >= cents(amount))
    .map(item => ({ item, owed: Math.max(0, owed(item)) / 100 }))
    .sort((first, second) => (second.owed > 0) - (first.owed > 0) || second.item.transaction_date - first.item.transaction_date);
}

// Only a single exact match is suggested, so ordinary income isn't mistaken for a friend paying back.
export function likelyReturn(data, { amount, date }) {
  const exact = returnOptions(data, { amount, date }).filter(({ item, owed }) => owed >= amount && (owed === amount || (item.group_people && item.amount === amount)));
  return exact.length === 1 ? exact[0].item.id : null;
}

export function withReturn(transaction, forId) {
  const { for_id, ...plain } = transaction;
  return forId && plain.type === 'credit' && plain.category_id === moneyBack ? { ...plain, for_id: forId } : plain;
}
