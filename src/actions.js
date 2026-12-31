import { learnedCategory, refreshSuggestions } from './categories.js';
import { allCategories, cooldown, createTransaction, generateId, parseSms, positiveAmount, withCategory } from './domain.js';
import { withGroup } from './group.js';

const requireText = (value, message) => {
  const text = String(value ?? '').trim();
  if (!text) throw new Error(message);
  return text;
};

export function addTransaction(data, form) {
  return { ...data, transactions: [withGroup(createTransaction(form, allCategories(data)), form.group), ...data.transactions] };
}

export function importMessage(data, text) {
  const parsed = parseSms(text || '');
  if (!parsed) throw new Error('No completed payment found in this message.');
  if (data.transactions.some(item => item.sms_hash === parsed.sms_hash)) throw new Error('This message has already been imported.');
  const learned = learnedCategory(data, parsed.merchant_name, parsed.type);
  return { ...data, transactions: [learned ? withCategory(parsed, learned) : parsed, ...data.transactions] };
}

export function changeCategory(data, id, categoryId, group = null) {
  const saved = data.transactions.find(item => item.id === id);
  const category = allCategories(data).find(item => item.id === categoryId)
    || (saved?.category_id === categoryId && { id: categoryId, name: saved.category_name, icon: saved.category_icon, essential: saved.bucket_id === 'essentials' });
  if (!category) throw new Error('Choose a category.');
  return refreshSuggestions({
    ...data,
    transactions: data.transactions.map(item => {
      if (item.id !== id) return item;
      const { split, ...plain } = item;
      return { ...withCategory(withGroup(plain, group), category), synced: 0 };
    }),
  });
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

export const setTheme = (data, theme) => ({ ...data, settings: { ...data.settings, theme } });
