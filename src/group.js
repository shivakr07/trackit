import { positiveAmount } from './domain.js';
import { friendKey, parseNames } from './friends.js';

export const newGroup = () => ({ mode: 'people', people: '', share: '', names: '' });

function peopleIn(group) {
  const named = parseNames(group.names).length;
  return Number(group.people) || (named ? named + 1 : 0);
}

function friendShares(total, mine, group, saved = []) {
  const names = parseNames(group.names);
  const each = group.mode === 'people' ? mine : Math.round((total - mine) * 100 / (names.length || 1)) / 100;
  if (each <= 0) return [];
  return names.map(name => ({ name, amount: each, ...(saved.some(friend => friend.paid && friendKey(friend.name) === friendKey(name)) && { paid: true }) }));
}

export function myShare(total, group) {
  if (group.mode === 'share') {
    const share = positiveAmount(group.share);
    if (share > total) throw new Error('Your share can\'t be more than the total.');
    return share;
  }
  const people = peopleIn(group);
  if (!Number.isInteger(people) || people < 2 || people > 100) throw new Error('Enter how many people, including you (2 to 100).');
  if (parseNames(group.names).length >= people) throw new Error('You named more friends than people sharing the bill.');
  return Math.round(total * 100 / people) / 100;
}

export const fullAmount = item => item.group_total ?? item.amount;

export function withGroup(transaction, group) {
  const total = fullAmount(transaction);
  const { group_total, group_people, group_friends, ...plain } = transaction;
  if (!group || transaction.type !== 'debit') return { ...plain, amount: total };
  const amount = myShare(total, group);
  const friends = friendShares(total, amount, group, group_friends);
  return { ...plain, amount, group_total: total, group_people: group.mode === 'people' ? peopleIn(group) : null, ...(friends.length && { group_friends: friends }) };
}

export function groupOf(item) {
  if (!item.group_total) return null;
  const names = (item.group_friends || []).map(({ name }) => name).join(', ');
  return item.group_people ? { mode: 'people', people: String(item.group_people), share: '', names } : { mode: 'share', people: '', share: String(item.amount), names };
}

export function groupSummary(transactions) {
  const items = transactions.filter(item => item.group_total);
  const sum = read => items.reduce((total, item) => total + Math.round(read(item) * 100), 0);
  const paid = sum(fullAmount);
  const mine = sum(item => item.amount);
  return { items, paid: paid / 100, mine: mine / 100, others: (paid - mine) / 100 };
}
