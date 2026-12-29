import { bucketNames, categories, generateId, positiveAmount } from './domain.js';

const cents = value => Math.round((value || 0) * 100);
const sum = values => values.reduce((total, value) => total + value, 0);

export const bucketOf = item => item.bucket_id || (categories.find(category => category.id === item.category_id)?.essential ? 'essentials' : 'fun');

export function planAmounts({ settings, goals }) {
  const salary = cents(settings.monthlyIncome);
  const percent = key => Math.round(salary * settings.allocations[key] / 100);
  const essentials = settings.bills === undefined ? percent('essentials') : cents(settings.bills);
  const savings = settings.savings === undefined ? percent('savings') : sum(settings.savings.map(item => cents(item.amount)));
  const goalSavings = sum(goals.filter(goal => goal.status === 'active').map(goal => cents(goal.monthly_amount)));
  return { salary: salary / 100, essentials: essentials / 100, savings: savings / 100, goals: goalSavings / 100, fun: (salary - essentials - savings - goalSavings) / 100 };
}

export function savePlan(data, form, now = new Date()) {
  const savings = form.savings.filter(item => item.name.trim() || String(item.amount).trim()).map(item => {
    if (!item.name.trim()) throw new Error('Say what each saving is for.');
    return { id: item.id || generateId(), name: item.name.trim(), amount: positiveAmount(item.amount) };
  });
  const settings = {
    ...data.settings, displayName: form.displayName.trim() || 'Friend', monthlyIncome: positiveAmount(form.salary),
    bills: Number(form.bills || 0) === 0 ? 0 : positiveAmount(form.bills), savings, onboardingDone: true,
  };
  const plan = planAmounts({ ...data, settings });
  if (plan.fun < 0) throw new Error('Bills and savings come to more than your salary.');
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const buckets = data.buckets.filter(bucket => bucket.month !== month || bucket.year !== year);
  for (const [type, name] of Object.entries(bucketNames)) buckets.push({ id: generateId(), name, type, allocated_amount: plan[type], spent_amount: 0, month, year });
  return { ...data, settings, buckets };
}

export function dailyAllowance(data, now = new Date()) {
  const plan = planAmounts(data);
  if (!plan.salary) return null;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const spent = (bucket, from, to) => sum(data.transactions.filter(item => item.type === 'debit' && bucketOf(item) === bucket && item.transaction_date >= from && item.transaction_date < to).map(item => cents(item.amount)));
  const bills = Math.max(cents(plan.essentials), spent('essentials', monthStart, tomorrow));
  const spentBefore = spent('fun', monthStart, today);
  const spentToday = spent('fun', today, tomorrow);
  const saving = cents(plan.savings) + cents(plan.goals);
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
  const pool = cents(plan.salary) - saving - bills - spentBefore;
  // Whole rupees, rounded down so the days never add up to more than the pool.
  const allowance = Math.max(0, Math.floor(pool / daysLeft / 100) * 100);
  return {
    salary: plan.salary, saving: saving / 100, bills: bills / 100, spentBefore: spentBefore / 100, daysLeft,
    allowance: allowance / 100, spentToday: spentToday / 100, left: Math.max(0, allowance - spentToday) / 100, short: Math.max(0, -pool) / 100,
  };
}

// Compares spending with an even pace through the month: 1 is well under, 5 is well over.
export function spendingLevel(daily, now = new Date()) {
  const free = daily.salary - daily.saving - daily.bills;
  const spent = daily.spentBefore + daily.spentToday;
  if (spent > free) return 5;
  if (!spent) return 1;
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  // Counts at least three days so one early purchase doesn't look like overspending.
  const pace = spent / (free * Math.max(3, now.getDate()) / days);
  const limits = [0.5, 0.8, 1, 1.25];
  const index = limits.findIndex(limit => pace <= limit);
  return index < 0 ? 5 : index + 1;
}

const messages = {
  1: ['Wow, you\'ve hardly spent anything! Treat yourself to something small.', 'Superb control this month. Your savings are smiling!', 'You\'re way under your plan. Enjoy your day!'],
  2: ['Great going! You\'re spending less than planned.', 'Nice work. You have room for something fun.', 'You\'re comfortably on track. Keep it up!'],
  3: ['Right on plan. Well done!', 'Good balance so far. Stay with it!', 'You\'re on pace. A steady day keeps it that way.'],
  4: ['You\'re a little ahead of your plan. An easy day will fix it.', 'Spending is slightly high. Maybe skip one extra today?', 'Almost on track. A small saving today helps.'],
  5: ['Spending is high this month. Let\'s keep today to essentials.', 'Time for a low-spend day. You can turn this around!', 'You\'re well ahead of your plan. Every rupee saved today helps.'],
};
export const messageFor = (level, now = new Date()) => messages[level][now.getDate() % messages[level].length];
