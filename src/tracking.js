import { emptyData } from './persistence.js';

const midnight = (year, month, day) => new Date(year, month, day).getTime();
export const dayText = time => new Date(time).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export function tracked(data) {
  const { startDate } = data.settings;
  return startDate ? { ...data, transactions: data.transactions.filter(item => item.transaction_date >= startDate) } : data;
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
