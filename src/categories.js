import { likelyReturn } from './counting.js';
import { allCategories, categories, generateId, guessCategory, moneyBack, notCounted } from './domain.js';
import { isEmiPayment } from './emi.js';
import { matchRepayment } from './friends.js';

export const categoryIcons = [
  'pricetag-outline', 'heart-outline', 'paw-outline', 'barbell-outline', 'airplane-outline', 'gift-outline',
  'book-outline', 'game-controller-outline', 'cut-outline', 'construct-outline', 'people-outline', 'leaf-outline',
];

const other = categories[categories.length - 1];
const unnamed = ['', 'payment', 'moneyreceived', 'manualtransaction', 'banktransaction'];
const payee = name => String(name ?? '').toLowerCase().replace(/[\s.,'_*&-]+/g, '');

// The usual category for this name in its last five sorted payments; a tie goes to the latest.
export function learnedCategory(data, merchant, type) {
  const key = payee(merchant);
  if (unnamed.includes(key)) return null;
  const available = allCategories(data);
  const recent = data.transactions
    .filter(item => item.type === type && !item.split && item.category_id !== other.id && payee(item.merchant_name) === key && available.some(category => category.id === item.category_id))
    .sort((first, second) => second.transaction_date - first.transaction_date)
    .slice(0, 5);
  const counts = new Map();
  for (const item of recent) counts.set(item.category_id, (counts.get(item.category_id) || 0) + 1);
  let best = null;
  for (const [id, count] of counts) if (!best || count > best.count) best = { id, count };
  return best && available.find(category => category.id === best.id);
}

export const suggestCategory = (data, merchant, type) => learnedCategory(data, merchant, type) || guessCategory(merchant, type);

const hints = { own: notCounted, back: moneyBack };

// A matching bill or refund says more about money received than what the same person sent last time.
export function suggestFor(data, item) {
  const credit = item.type === 'credit';
  if (isEmiPayment(data, item)) return { categoryId: 'cat-05' };
  const refund = credit && data.transactions.some(({ id }) => id === item.refundOf) && item.refundOf;
  const repayment = credit && !refund && matchRepayment(data, item);
  if (repayment) return repayment;
  const link = refund || (credit && likelyReturn(data, item));
  if (link) return { categoryId: moneyBack, forId: link };
  const hinted = hints[item.hint];
  return { categoryId: (credit && hinted) || learnedCategory(data, item.merchant, item.type)?.id || hinted || guessCategory(item.merchant, item.type).id };
}

export const refreshSuggestions = data => ({
  ...data, queue: data.queue.map(({ forId, ...item }) => ({ ...item, ...suggestFor(data, item) })),
});

export function createCategory(data, { name, icon, essential }) {
  const text = String(name ?? '').trim();
  if (!text) throw new Error('Enter a category name.');
  if (text.length > 24) throw new Error('Use 24 characters or fewer.');
  if (allCategories(data).some(category => category.name.toLowerCase() === text.toLowerCase())) throw new Error('You already have this category.');
  return { id: `own-${generateId()}`, name: text, icon, essential };
}

export const addCategory = (data, category) => ({ ...data, settings: { ...data.settings, categories: [...(data.settings.categories || []), category] } });

export const removeCategory = (data, id) => refreshSuggestions({
  ...data, settings: { ...data.settings, categories: (data.settings.categories || []).filter(category => category.id !== id) },
});
