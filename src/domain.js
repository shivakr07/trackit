import { readPayment } from './messages.js';

export const categories = [
  ['cat-01', 'Food & Drinks', 'restaurant-outline', '#FF6B35', false],
  ['cat-02', 'Groceries', 'cart-outline', '#4CAF50', true],
  ['cat-03', 'Transport', 'car-outline', '#2196F3', false],
  ['cat-04', 'Shopping', 'bag-outline', '#E91E63', false],
  ['cat-05', 'Home & Bills', 'home-outline', '#795548', true],
  ['cat-06', 'Phone & Internet', 'phone-portrait-outline', '#607D8B', true],
  ['cat-07', 'Entertainment', 'film-outline', '#9C27B0', false],
  ['cat-08', 'Health', 'medical-outline', '#F44336', true],
  ['cat-09', 'Education', 'school-outline', '#3F51B5', false],
  ['cat-10', 'Transfers', 'swap-horizontal-outline', '#FF9800', false],
  ['cat-11', 'Income', 'wallet-outline', '#4CAF50', false],
  ['cat-13', 'Not counted', 'remove-circle-outline', '#6B7280', false],
  ['cat-14', 'Money back', 'return-down-back-outline', '#4CAF50', false],
  ['cat-12', 'Other', 'ellipsis-horizontal-outline', '#6B7280', false],
].map(([id, name, icon, color, essential]) => ({ id, name, icon, color, essential }));

export const allCategories = data => [...categories.slice(0, -1), ...(data.settings.categories || []), categories[categories.length - 1]];

export const notCounted = 'cat-13';
export const moneyBack = 'cat-14';
const neutral = [notCounted, moneyBack];
export const isNeutral = item => neutral.includes(item.category_id ?? item.categoryId);
export const categoriesFor = (data, type) => allCategories(data).filter(({ id }) => type === 'debit' ? !['cat-11', moneyBack].includes(id) : ['cat-11', 'cat-12', ...neutral].includes(id) || id.startsWith('own-'));

export const withCategory = (item, category) => ({
  ...item, category_id: category.id, category_name: category.name, category_icon: category.icon,
  bucket_id: item.type === 'debit' && !neutral.includes(category.id) ? (category.essential ? 'essentials' : 'fun') : null,
});

export const bucketNames = {
  essentials: 'Bills & Essentials', fun: 'Spend Freely', goals: 'Goals', savings: 'Future Me',
};
export const cooldown = 48 * 60 * 60 * 1000;
export const money = value => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: Number.isInteger(Number(value) || 0) ? 0 : 2, maximumFractionDigits: 2,
}).format(Number(value) || 0);
export const generateId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export function positiveAmount(value) {
  if (typeof value !== 'string' && typeof value !== 'number') throw new Error('Enter a valid amount.');
  const text = String(value).trim().replaceAll(',', '');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('Use a positive amount with at most two decimal places.');
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount <= 0 || amount >= 100000000) throw new Error('Enter an amount between 0 and 100,000,000.');
  return amount;
}

export function monthSummary(transactions, date = new Date()) {
  return summarize(transactions, new Date(date.getFullYear(), date.getMonth(), 1).getTime(), new Date(date.getFullYear(), date.getMonth() + 1, 1).getTime());
}

export function summarize(transactions, start, end) {
  const selected = transactions.filter(item => item.transaction_date >= start && item.transaction_date < end);
  let income = 0;
  let spending = 0;
  const groups = {};
  for (const item of selected) {
    if (isNeutral(item)) continue;
    const cents = Math.round(item.amount * 100);
    if (item.type === 'credit') income += cents;
    else {
      spending += cents;
      const category = item.category_name || 'Other';
      groups[category] = (groups[category] || 0) + cents;
    }
  }
  return {
    income: income / 100, spending: spending / 100, saved: (income - spending) / 100,
    count: selected.length,
    byCategory: Object.entries(groups).map(([name, amount]) => ({ name, amount: amount / 100 })).sort((first, second) => second.amount - first.amount),
  };
}

// Expects transactions sorted newest first.
export function groupByDay(transactions) {
  const groups = [];
  for (const item of transactions) {
    const when = new Date(item.transaction_date);
    const day = new Date(when.getFullYear(), when.getMonth(), when.getDate()).getTime();
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [], cents: 0 });
    const group = groups.at(-1);
    group.items.push(item);
    if (item.type === 'debit' && !isNeutral(item)) group.cents += Math.round(item.amount * 100);
  }
  return groups.map(({ day, items, cents }) => ({ day, items, spent: cents / 100 }));
}

export function guessCategory(merchant, type) {
  if (type === 'credit') return categories.find(category => category.name === 'Income');
  const rules = [
    [/swiggy|zomato|restaurant|cafe|food/i, 'Food & Drinks'],
    [/grocery|grocer|bigbasket|blinkit|zepto|dmart/i, 'Groceries'],
    [/\b(?:uber|ola|metro|petrol|fuel|rail|irctc)/i, 'Transport'],
    [/amazon|flipkart|myntra|shopping/i, 'Shopping'],
    [/netflix|spotify|hotstar|cinema/i, 'Entertainment'],
    [/airtel|jio|vodafone|internet/i, 'Phone & Internet'],
    [/hospital|pharmacy|medical/i, 'Health'],
    [/\brent\b|electricity|water bill|gas bill/i, 'Home & Bills'],
  ];
  const name = rules.find(([pattern]) => pattern.test(merchant || ''))?.[1] || 'Other';
  return categories.find(category => category.name === name);
}

export function createTransaction({ amount, type, merchant, categoryId, paymentMode = 'manual', date = Date.now(), smsHash = null }, available = categories) {
  if (!['debit', 'credit'].includes(type)) throw new Error('Choose expense or income.');
  const category = available.find(item => item.id === categoryId) || guessCategory(merchant, type);
  const timestamp = Number(date);
  if (!Number.isFinite(timestamp) || Number.isNaN(new Date(timestamp).getTime())) throw new Error('Invalid transaction date.');
  return withCategory({
    id: generateId(), amount: positiveAmount(amount), type, merchant_name: merchant?.trim() || 'Manual transaction',
    payment_mode: paymentMode, transaction_date: timestamp, sms_hash: smsHash, synced: 0,
  }, category);
}

export function parseSms(text, date = Date.now()) {
  const normalized = String(text).replace(/\s+/g, ' ').trim();
  const payment = readPayment(normalized);
  if (!payment) return null;
  let hash = 2166136261;
  for (const character of normalized) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return createTransaction({ ...payment, merchant: payment.merchant || 'Bank transaction', date, smsHash: `sms-${(hash >>> 0).toString(16)}` });
}

export function validateBackup(value) {
  if (!value || value.format !== 'trackit-recovered-v1' || !Array.isArray(value.transactions) || !Array.isArray(value.goals) || !Array.isArray(value.deposits) || !Array.isArray(value.wants) || !value.settings || typeof value.settings !== 'object') throw new Error('Not a Trackit recovery backup.');
  const settings = value.settings;
  const allocationValues = Object.keys(bucketNames).map(key => settings.allocations?.[key]);
  if (typeof settings.displayName !== 'string' || typeof settings.onboardingDone !== 'boolean' || !Number.isFinite(settings.monthlyIncome) || settings.monthlyIncome < 0 || allocationValues.some(amount => !Number.isFinite(amount) || amount < 0 || amount > 100) || Math.abs(allocationValues.reduce((total, amount) => total + amount, 0) - 100) > 0.001) throw new Error('Invalid settings in backup.');
  if (settings.bills !== undefined && !(Number.isFinite(settings.bills) && settings.bills >= 0)) throw new Error('Invalid bills in backup.');
  if (settings.savings !== undefined && !(Array.isArray(settings.savings) && settings.savings.every(item => typeof item?.name === 'string' && Number.isFinite(item.amount) && item.amount > 0))) throw new Error('Invalid savings in backup.');
  if (settings.startDate !== undefined && !(Number.isFinite(settings.startDate) && settings.startDate > 0)) throw new Error('Invalid start date in backup.');
  if (settings.planPeriod !== undefined && !['week', 'month', 'year'].includes(settings.planPeriod)) throw new Error('Invalid plan period in backup.');
  if (settings.categories !== undefined && !(Array.isArray(settings.categories) && settings.categories.every(item => typeof item?.id === 'string' && item.id.startsWith('own-') && typeof item.name === 'string' && item.name && typeof item.icon === 'string' && typeof item.essential === 'boolean'))) throw new Error('Invalid categories in backup.');
  if (settings.friendReminders !== undefined && !['on', 'off'].includes(settings.friendReminders)) throw new Error('Invalid reminder setting in backup.');
  const ids = new Set();
  for (const item of value.transactions) {
    positiveAmount(item.amount);
    if (typeof item.id !== 'string' || !item.id || ids.has(item.id) || !['credit', 'debit'].includes(item.type) || !Number.isFinite(item.transaction_date)) throw new Error('Invalid transaction in backup.');
    if (typeof item.merchant_name !== 'string' || typeof item.category_name !== 'string' || typeof item.payment_mode !== 'string') throw new Error('Invalid transaction labels in backup.');
    if (item.group_total != null && !(Number.isFinite(item.group_total) && item.group_total >= item.amount)) throw new Error('Invalid group expense in backup.');
    if (item.group_friends !== undefined && !(Array.isArray(item.group_friends) && item.group_friends.every(friend => typeof friend?.name === 'string' && friend.name && Number.isFinite(friend.amount) && friend.amount > 0))) throw new Error('Invalid friends in backup.');
    ids.add(item.id);
  }
  for (const goal of value.goals) {
    positiveAmount(goal.target_amount);
    if (!goal.id || !goal.name || !Number.isFinite(goal.saved_amount) || goal.saved_amount < 0 || !['active', 'paused', 'achieved', 'cancelled'].includes(goal.status)) throw new Error('Invalid goal in backup.');
  }
  for (const deposit of value.deposits) {
    positiveAmount(deposit.amount);
    if (!value.goals.some(goal => goal.id === deposit.goal_id) || !Number.isFinite(deposit.deposited_at)) throw new Error('Invalid goal deposit in backup.');
  }
  for (const want of value.wants) {
    positiveAmount(want.amount);
    if (!want.id || !want.name || !Number.isFinite(want.created_at) || !['waiting', 'bought', 'skipped'].includes(want.status)) throw new Error('Invalid want-list item in backup.');
    if (typeof want.reason !== 'string') throw new Error('Invalid want-list reason in backup.');
  }
  if (!Array.isArray(value.buckets)) throw new Error('Invalid buckets in backup.');
  for (const loan of value.loans ?? []) {
    positiveAmount(loan.amount);
    if (!loan.id || typeof loan.name !== 'string' || !loan.name || !Number.isInteger(loan.months) || loan.months < 1 || loan.months > 480 || !Number.isFinite(loan.firstDue)) throw new Error('Invalid EMI in backup.');
  }
  for (const item of value.family ?? []) {
    if (!item.id || ['kind', 'name', 'last4', 'place'].some(key => typeof item[key] !== 'string') || !item.name || !['yes', 'no', 'unsure'].includes(item.nominee)) throw new Error('Invalid family list in backup.');
  }
  for (const item of value.queue ?? []) {
    positiveAmount(item.amount);
    if (!item.id || !['credit', 'debit'].includes(item.type) || !Number.isFinite(item.date) || !allCategories(value).some(category => category.id === item.categoryId)) throw new Error('Invalid waiting payment in backup.');
  }
  for (const item of value.seen ?? []) {
    if (!item.id || !Number.isFinite(item.date) || !Array.isArray(item.sources) || !Array.isArray(item.captureIds)) throw new Error('Invalid payment history in backup.');
  }
  for (const bucket of value.buckets) {
    if (!bucketNames[bucket.type] || !Number.isFinite(bucket.allocated_amount) || bucket.allocated_amount < 0 || !Number.isInteger(bucket.month) || bucket.month < 1 || bucket.month > 12 || !Number.isInteger(bucket.year)) throw new Error('Invalid bucket in backup.');
  }
  return value;
}