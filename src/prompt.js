import { monthSummary } from './domain.js';
import { groupSummary } from './group.js';
import { dailyAllowance, planAmounts } from './plan.js';

export function describeData(data, shareNames, now = new Date()) {
  const month = offset => {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const { income, spending, byCategory } = monthSummary(data.transactions, date);
    return { month: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, income, spending, byCategory };
  };
  const daily = dailyAllowance(data, now);
  const thisMonth = data.transactions.filter(item => item.transaction_date >= new Date(now.getFullYear(), now.getMonth(), 1).getTime());
  const { paid, mine } = groupSummary(thisMonth);
  return {
    today: `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`, currency: 'INR', monthlyPlan: planAmounts(data),
    savingFor: (data.settings.savings || []).map(({ name, amount }) => ({ name, monthly: amount })),
    freeToSpendToday: daily && { left: daily.left, daysLeftInMonth: daily.daysLeft },
    months: [month(0), month(1), month(2)], groupThisMonth: { paid, myShare: mine },
    goals: data.goals.map(({ name, target_amount, saved_amount, monthly_amount, status }) => ({ name, target: target_amount, saved: saved_amount, monthly: monthly_amount, status })),
    recent: [...data.transactions].sort((first, second) => second.transaction_date - first.transaction_date).slice(0, 60).map(item => ({
      date: new Date(item.transaction_date).toISOString().slice(0, 10), type: item.type, category: item.category_name, amount: item.amount, ...(shareNames && { name: item.merchant_name }),
    })),
  };
}

export const buildPrompt = (data, question, shareNames, now = new Date()) => `${question}

Use only my expense data below. Amounts are in Indian rupees. Keep the answer short, friendly and specific, and don't suggest specific investments.

My data from Trackit:
${JSON.stringify(describeData(data, shareNames, now))}`;
