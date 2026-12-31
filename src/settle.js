import { refreshSuggestions } from './categories.js';
import { withReturn } from './counting.js';
import { allCategories, createTransaction, isNeutral } from './domain.js';
import { withGroup } from './group.js';

const cents = value => Math.round(value * 100);

export function queueTotals(queue) {
  const sum = type => queue.filter(item => item.type === type && !isNeutral(item)).reduce((total, item) => total + cents(item.amount), 0) / 100;
  return { spent: sum('debit'), received: sum('credit') };
}

export function suggestedTotals(data) {
  const totals = new Map();
  for (const item of data.queue) {
    if (item.type === 'debit' || isNeutral(item)) totals.set(item.categoryId, (totals.get(item.categoryId) || 0) + cents(item.amount));
  }
  return [...totals].map(([categoryId, amount]) => ({ category: allCategories(data).find(category => category.id === categoryId), amount: amount / 100 }))
    .sort((first, second) => second.amount - first.amount);
}

const toTransaction = (data, item, categoryId, amount = item.amount, forId = item.forId) => withReturn({
  ...createTransaction({
    amount, type: item.type, categoryId, paymentMode: item.paymentMode, date: item.date,
    merchant: item.merchant || (item.type === 'credit' ? 'Money received' : 'Payment'),
  }, allCategories(data)),
  seen_id: item.id,
}, forId);

const finish = (data, transactions) => ({ ...data, queue: [], transactions: [...transactions, ...data.transactions] });

export const quickSettle = data => finish(data, data.queue.map(item => toTransaction(data, item, item.categoryId)));

export function settleOne(data, id, categoryId, group = null, forId = null) {
  const item = data.queue.find(candidate => candidate.id === id);
  if (!item) throw new Error('This payment was already sorted.');
  return refreshSuggestions({ ...data, queue: data.queue.filter(candidate => candidate.id !== id), transactions: [withGroup(toTransaction(data, item, categoryId, item.amount, forId), group), ...data.transactions] });
}

export const discardOne = (data, id) => ({ ...data, queue: data.queue.filter(item => item.id !== id) });

export const equalShares = categoryIds => categoryIds.map(categoryId => ({ categoryId, percent: 100 / categoryIds.length }));

export function shareAmounts(total, shares) {
  const percentages = shares.map(share => Number(share.percent));
  if (!shares.length) throw new Error('Choose at least one category.');
  if (percentages.some(value => !Number.isFinite(value) || value <= 0)) throw new Error('Give every category more than 0%.');
  if (Math.abs(percentages.reduce((sum, value) => sum + value, 0) - 100) > 0.001) throw new Error('The shares must add up to 100%.');
  const exact = percentages.map(value => cents(total) * value / 100);
  const amounts = exact.map(value => Math.floor(value + 1e-6));
  const byRemainder = exact.map((value, index) => index).sort((first, second) => (exact[second] - amounts[second]) - (exact[first] - amounts[first]));
  let left = cents(total) - amounts.reduce((sum, value) => sum + value, 0);
  for (let position = 0; left > 0; position += 1, left -= 1) amounts[byRemainder[position % byRemainder.length]] += 1;
  return shares.map((share, index) => ({ categoryId: share.categoryId, amount: amounts[index] / 100 }));
}

export function splitQueue(data, shares) {
  const targets = shareAmounts(queueTotals(data.queue).spent, shares).map(target => ({ ...target, left: cents(target.amount) }));
  const transactions = [];
  let index = 0;
  for (const item of data.queue) {
    if (item.type === 'credit' || isNeutral(item)) { transactions.push(toTransaction(data, item, item.categoryId)); continue; }
    let remaining = cents(item.amount);
    while (remaining > 0) {
      while (targets[index].left === 0) index += 1;
      const part = Math.min(remaining, targets[index].left);
      // A split shares out the total, so it says nothing about this shop's own category.
      transactions.push({ ...toTransaction(data, item, targets[index].categoryId, part / 100), split: true });
      targets[index].left -= part;
      remaining -= part;
    }
  }
  return finish(data, transactions);
}
