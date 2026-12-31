import { applyReturns } from './counting.js';
import { emptyData } from './persistence.js';

const midnight = (year, month, day) => new Date(year, month, day).getTime();
export const dayText = time => new Date(time).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export function tracked(data) {
  const { startDate } = data.settings;
  const transactions = applyReturns(data.transactions);
  return { ...data, transactions: startDate ? transactions.filter(item => item.transaction_date >= startDate) : transactions };
}

export const dayInput = time => {
  const date = new Date(time);
  return [String(date.getDate()).padStart(2, '0'), String(date.getMonth() + 1).padStart(2, '0'), date.getFullYear()].join('/');
};

// Keeps the original time of day, so payments stay in order.
export function paymentTime(text, original = Date.now(), now = Date.now()) {
  const day = parseDay(text);
  if (dayInput(original) === dayInput(day)) return original;
  if (day > now) throw new Error('The date can\'t be in the future.');
  const time = new Date(original);
  return Math.min(now, new Date(day).setHours(time.getHours(), time.getMinutes(), time.getSeconds()));
}

export function startOptions(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  return [
    ['Everything', null], ['Today', midnight(year, month, now.getDate())], ['This month', midnight(year, month, 1)],
    ['Next month', midnight(year, month + 1, 1)], ['This year', midnight(year, 0, 1)], ['Next year', midnight(year + 1, 0, 1)],
  ].filter(([, time], index, all) => all.findIndex(option => option[1] === time) === index);
}

export function parseDay(text) {
  const [, day, month, year] = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(String(text).trim()) || [];
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (!year || Number(year) < 2000 || date.getDate() !== Number(day) || date.getMonth() !== Number(month) - 1) throw new Error('Enter the date as DD/MM/YYYY.');
  return date.getTime();
}

export function setStart(data, startDate) {
  const { startDate: previous, ...settings } = data.settings;
  if (!startDate) return { ...data, settings };
  return { ...data, settings: { ...settings, startDate }, queue: data.queue.filter(item => item.date >= startDate) };
}

// Alerts already read stay in "seen" so a late duplicate can't bring a deleted payment back.
export function erase(data, everything) {
  if (!everything) return { ...data, transactions: [], queue: [] };
  const fresh = emptyData();
  const { theme } = data.settings;
  return { ...fresh, seen: data.seen, settings: { ...fresh.settings, ...(theme && { theme }) } };
}
