import { counted } from './counting.js';
import { emisToSetAside } from './emi.js';
import { bucketNames, categories, generateId, isNeutral, positiveAmount } from './domain.js';

const cents = value => Math.round((value || 0) * 100);
const sum = values => values.reduce((total, value) => total + value, 0);

export const bucketOf = item => isNeutral(item) ? null : item.bucket_id || (categories.find(category => category.id === item.category_id)?.essential ? 'essentials' : 'fun');

export function planAmounts({ settings, goals, loans }, now = new Date()) {
  const salary = cents(settings.monthlyIncome);
  const percent = key => Math.round(salary * settings.allocations[key] / 100);
  const bills = settings.bills === undefined ? percent('essentials') : cents(settings.bills);
  const emis = cents(emisToSetAside(loans, now));
  const essentials = bills + emis;
  const savings = settings.savings === undefined ? percent('savings') : sum(settings.savings.map(item => cents(item.amount)));
  const goalSavings = sum(goals.filter(goal => goal.status === 'active').map(goal => cents(goal.monthly_amount)));
  return { salary: salary / 100, essentials: essentials / 100, bills: bills / 100, emis: emis / 100, savings: savings / 100, goals: goalSavings / 100, fun: (salary - essentials - savings - goalSavings) / 100 };
}

const perMonth = { week: 52 / 12, month: 1, year: 1 / 12 };
export const toMonthly = (value, period) => Math.round(value * perMonth[period] * 100) / 100;
// Whole rupees, so ₹1,00,000 a year doesn't come back as ₹99,999.96.
export const fromMonthly = (value, period) => period === 'month' ? value : Math.round(value / perMonth[period]);

export function savePlan(data, form, now = new Date()) {
  const period = form.period || 'month';
  const monthly = value => toMonthly(positiveAmount(value), period);
  const savings = form.savings.filter(item => item.name.trim() || String(item.amount).trim()).map(item => {
    return { id: item.id || generateId(), name: item.name.trim() || 'Savings', amount: monthly(item.amount) };
  });
  const settings = {
    ...data.settings, displayName: form.displayName.trim() || 'Friend', monthlyIncome: monthly(form.salary), planPeriod: period,
    bills: Number(form.bills || 0) === 0 ? 0 : monthly(form.bills), savings, onboardingDone: true,
  };
  const plan = planAmounts({ ...data, settings }, now);
  if (plan.fun < 0) throw new Error(plan.emis ? 'Bills, EMIs and savings come to more than your salary.' : 'Bills and savings come to more than your salary.');
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const buckets = data.buckets.filter(bucket => bucket.month !== month || bucket.year !== year);
  for (const [type, name] of Object.entries(bucketNames)) buckets.push({ id: generateId(), name, type, allocated_amount: plan[type], spent_amount: 0, month, year });
  return { ...data, settings, buckets };
}

export function dailyAllowance(data, now = new Date()) {
  const plan = planAmounts(data, now);
  if (!plan.salary) return null;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const start = data.settings.startDate || 0;
  if (start >= tomorrow) return null;
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const startDay = start > monthStart ? new Date(start).getDate() : 1;
  const { transactions } = counted(data);
  const spent = (bucket, from, to) => sum(transactions.filter(item => item.type === 'debit' && bucketOf(item) === bucket && item.transaction_date >= from && item.transaction_date < to).map(item => cents(item.amount)));
  const bills = Math.max(cents(plan.essentials), spent('essentials', monthStart, tomorrow));
  const spentBefore = spent('fun', monthStart, today);
  const spentToday = spent('fun', today, tomorrow);
  const saving = cents(plan.savings) + cents(plan.goals);
  const daysLeft = days - now.getDate() + 1;
  // Days before tracking began take their even share, so a late start doesn't free up the whole month.
  const beforeStart = Math.round(Math.max(0, cents(plan.salary) - saving - bills) * (startDay - 1) / days);
  const pool = cents(plan.salary) - saving - bills - beforeStart - spentBefore;
  // Whole rupees, rounded down so the days never add up to more than the pool.
  const allowance = Math.max(0, Math.floor(pool / daysLeft / 100) * 100);
  return {
    salary: plan.salary, saving: saving / 100, bills: bills / 100, emis: plan.emis, spentBefore: spentBefore / 100, daysLeft, startDay, beforeStart: beforeStart / 100, monthLeft: Math.max(0, pool - spentToday) / 100,
    allowance: allowance / 100, spentToday: spentToday / 100, left: Math.max(0, allowance - spentToday) / 100, short: Math.max(0, -pool) / 100,
  };
}

// Compares spending with an even pace through the month: 1 is well under, 5 is well over.
export function spendingLevel(daily, now = new Date()) {
  const free = daily.salary - daily.saving - daily.bills - daily.beforeStart;
  const spent = daily.spentBefore + daily.spentToday;
  if (spent > free) return 5;
  if (!spent) return 1;
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - daily.startDay + 1;
  // Counts at least three days so one early purchase doesn't look like overspending.
  const pace = spent / (free * Math.min(days, Math.max(3, now.getDate() - daily.startDay + 1)) / days);
  const limits = [0.5, 0.8, 1, 1.25];
  const index = limits.findIndex(limit => pace <= limit);
  return index < 0 ? 5 : index + 1;
}

const messages = {
  1: ['Superb! Treat yourself a little.', 'Your savings are smiling!', 'Way under plan. Enjoy your day!'],
  2: ['Great going!', 'Nice work. Have some fun!', 'Comfortably on track!'],
  3: ['Right on plan!', 'Good balance. Keep it up!', 'On track. Stay steady!'],
  4: ['A little high. Go easy today.', 'Maybe skip one extra today?', 'Almost on track. Save a bit today.'],
  5: ['Stick to essentials today.', 'Try a low-spend day. You\'ve got this!', 'Spend less today to catch up.'],
};
export const messageFor = (level, now = new Date()) => messages[level][now.getDate() % messages[level].length];
