import { bucketNames, categories, cooldown, createTransaction, generateId, parseSms, positiveAmount } from './domain.js';
import { withGroup } from './group.js';

const requireText = (value, message) => {
  const text = String(value ?? '').trim();
  if (!text) throw new Error(message);
  return text;
};

export function addTransaction(data, form) {
  return { ...data, transactions: [withGroup(createTransaction(form), form.group), ...data.transactions] };
}

export function importMessage(data, text) {
  const parsed = parseSms(text || '');
  if (!parsed) throw new Error('No completed payment found in this message.');
  if (data.transactions.some(item => item.sms_hash === parsed.sms_hash)) throw new Error('This message has already been imported.');
  return { ...data, transactions: [parsed, ...data.transactions] };
}

export function changeCategory(data, id, categoryId, group = null) {
  const category = categories.find(item => item.id === categoryId);
  if (!category) throw new Error('Choose a category.');
  return {
    ...data,
    transactions: data.transactions.map(item => item.id !== id ? item : {
      ...withGroup(item, group), category_id: category.id, category_name: category.name, category_icon: category.icon,
      bucket_id: item.type === 'debit' ? (category.essential ? 'essentials' : 'fun') : null, synced: 0,
    }),
  };
}

export const removeTransaction = (data, id) => ({ ...data, transactions: data.transactions.filter(item => item.id !== id) });

export function addGoal(data, form) {
  const goal = {
    id: generateId(), name: requireText(form.name, 'Enter a goal name.'), target_amount: positiveAmount(form.amount), saved_amount: 0,
    monthly_amount: form.monthly ? positiveAmount(form.monthly) : null, target_date: null, icon: 'flag-outline', status: 'active',
  };
  return { ...data, goals: [...data.goals, goal] };
}

export function depositToGoal(data, id, value) {
  const goal = data.goals.find(item => item.id === id);
  if (!goal || goal.status !== 'active') throw new Error('This goal is not active.');
  const amount = positiveAmount(value);
  const saved = (Math.round(goal.saved_amount * 100) + Math.round(amount * 100)) / 100;
  return {
    ...data,
    goals: data.goals.map(item => item.id === id ? { ...item, saved_amount: saved, status: saved >= item.target_amount ? 'achieved' : item.status } : item),
    deposits: [...data.deposits, { id: generateId(), goal_id: id, amount, source: 'manual', deposited_at: Date.now() }],
  };
}

export const toggleGoal = (data, id) => ({
  ...data, goals: data.goals.map(item => item.id === id ? { ...item, status: item.status === 'paused' ? 'active' : 'paused' } : item),
});

export function addWant(data, form) {
  const want = { id: generateId(), name: requireText(form.name, 'Enter an item name.'), amount: positiveAmount(form.amount), reason: form.reason || '', created_at: Date.now(), status: 'waiting' };
  return { ...data, wants: [...data.wants, want] };
}

export function finishWant(data, id, status, now = Date.now()) {
  const want = data.wants.find(item => item.id === id);
  if (!want || want.status !== 'waiting') return data;
  if (status === 'bought' && now < want.created_at + cooldown) throw new Error('The 48-hour timer has not finished.');
  const next = status === 'bought' ? addTransaction(data, { amount: want.amount, type: 'debit', merchant: want.name, categoryId: 'cat-04' }) : data;
  return { ...next, wants: next.wants.map(item => item.id === id ? { ...item, status } : item) };
}

export function saveProfile(data, form, now = new Date()) {
  const monthlyIncome = form.monthlyIncome ? positiveAmount(form.monthlyIncome) : 0;
  const allocations = Object.fromEntries(Object.keys(bucketNames).map(key => [key, Number(form[key])]));
  const percentages = Object.values(allocations);
  if (percentages.some(value => !Number.isFinite(value) || value < 0 || value > 100) || Math.abs(percentages.reduce((total, value) => total + value, 0) - 100) > 0.001) throw new Error('Bucket percentages must add up to 100%.');
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const buckets = data.buckets.filter(bucket => bucket.month !== month || bucket.year !== year);
  for (const [type, percent] of Object.entries(allocations)) {
    buckets.push({ id: generateId(), name: bucketNames[type], type, allocated_amount: Math.round(monthlyIncome * percent) / 100, spent_amount: 0, month, year });
  }
  return { ...data, buckets, settings: { ...data.settings, displayName: String(form.displayName ?? '').trim() || 'Friend', monthlyIncome, allocations, onboardingDone: true } };
}

export const setTheme = (data, theme) => ({ ...data, settings: { ...data.settings, theme } });
