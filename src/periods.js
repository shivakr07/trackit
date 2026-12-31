import { summarize } from './domain.js';
import { bucketOf, planAmounts } from './plan.js';

export const periods = {
  '1W': { weeks: 1, name: 'week', plan: 'Weekly plan' }, '2W': { weeks: 2, name: '2 weeks', plan: '2-week plan' }, '1M': { months: 1, name: 'month', plan: 'Monthly plan' },
  '3M': { months: 3, name: '3 months', plan: '3-month plan' }, '6M': { months: 6, name: '6 months', plan: '6-month plan' }, '1Y': { months: 12, name: 'year', plan: 'Yearly plan' },
};
export const periodForPlan = { week: '1W', month: '1M', year: '1Y' };

export function rangeOf(period, offset = 0, now = new Date()) {
  const { weeks, months } = periods[period];
  const year = now.getFullYear();
  const month = now.getMonth();
  if (weeks) {
    const monday = now.getDate() - (now.getDay() + 6) % 7;
    return { weeks, start: new Date(year, month, monday + 7 * ((offset - 1) * weeks + 1)), end: new Date(year, month, monday + 7 * (offset * weeks + 1)) };
  }
  if (months === 12) return { months, start: new Date(year + offset, 0, 1), end: new Date(year + offset + 1, 0, 1) };
  return { months, start: new Date(year, month + (offset - 1) * months + 1, 1), end: new Date(year, month + offset * months + 1, 1) };
}

export function rangeTitle({ weeks, months, start, end }) {
  const text = (date, options) => date.toLocaleDateString('en-IN', options);
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
  if (weeks) return `${text(start, { day: 'numeric', month: 'short' })} - ${text(last, { day: 'numeric', month: 'short' })}`;
  if (months === 1) return text(start, { month: 'long', year: 'numeric' });
  if (months === 12) return String(start.getFullYear());
  return `${text(start, { month: 'short' })} - ${text(last, { month: 'short', year: 'numeric' })}`;
}

export const inRange = (item, { start, end }) => item.transaction_date >= start.getTime() && item.transaction_date < end.getTime();
export const rangeSummary = (transactions, { start, end }) => summarize(transactions, start.getTime(), end.getTime());

// One bar per day up to a month, then one per month.
export function barsOf(transactions, range) {
  const daily = range.weeks || range.months === 1;
  const bars = [];
  for (let start = range.start; start < range.end;) {
    const end = daily ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1) : new Date(start.getFullYear(), start.getMonth() + 1, 1);
    bars.push({ start, end, amount: summarize(transactions, start.getTime(), end.getTime()).spending });
    start = end;
  }
  return bars;
}

const covered = (start, end, from) => Math.max(0, Math.min(1, (end - from) / (end - start)));

export function plannedFor(data, type, { weeks, start, end }, now = new Date()) {
  const monthly = Math.max(0, planAmounts(data, now)[type]);
  const from = data.settings.startDate || 0;
  if (weeks) return Math.round(monthly * 12 / 52 * weeks * covered(start, end, from));
  let total = 0;
  for (let month = start; month < end;) {
    const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    const past = next <= now;
    const saved = past && data.buckets.find(bucket => bucket.type === type && bucket.month === month.getMonth() + 1 && bucket.year === month.getFullYear());
    total += (saved ? Math.max(0, saved.allocated_amount) : monthly) * covered(month, next, from);
    month = next;
  }
  return Math.round(total * 100) / 100;
}

export const spentFor = (data, type, range) => rangeSummary(data.transactions.filter(item => bucketOf(item) === type), range).spending;
