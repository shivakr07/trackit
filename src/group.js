import { positiveAmount } from './domain.js';

export const newGroup = () => ({ mode: 'people', people: '', share: '' });

export function myShare(total, group) {
  if (group.mode === 'share') {
    const share = positiveAmount(group.share);
    if (share > total) throw new Error('Your share can\'t be more than the total.');
    return share;
  }
  const people = Number(group.people);
  if (!Number.isInteger(people) || people < 2 || people > 100) throw new Error('Enter how many people, including you (2 to 100).');
  return Math.round(total * 100 / people) / 100;
}

export const fullAmount = item => item.group_total ?? item.amount;

export function withGroup(transaction, group) {
  const total = fullAmount(transaction);
  const { group_total, group_people, ...plain } = transaction;
  if (!group || transaction.type !== 'debit') return { ...plain, amount: total };
  return { ...plain, amount: myShare(total, group), group_total: total, group_people: group.mode === 'people' ? Number(group.people) : null };
}

export function groupOf(item) {
  if (!item.group_total) return null;
  return item.group_people ? { mode: 'people', people: String(item.group_people), share: '' } : { mode: 'share', people: '', share: String(item.amount) };
}

export function groupSummary(transactions) {
  const items = transactions.filter(item => item.group_total);
  const sum = read => items.reduce((total, item) => total + Math.round(read(item) * 100), 0);
  const paid = sum(fullAmount);
  const mine = sum(item => item.amount);
  return { items, paid: paid / 100, mine: mine / 100, others: (paid - mine) / 100 };
}
