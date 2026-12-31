import { money, positiveAmount } from './domain.js';
import { activeLoans, emiTotal, loanFor, monthlyPayment, safeShare, wholeMonths, yearlyRate } from './emi.js';
import { planAmounts } from './plan.js';

const round = value => Math.round(value * 100) / 100;
const optional = value => String(value ?? '').trim() && Number(value) !== 0 ? positiveAmount(value) : 0;
const smallExtra = 0.05;
const monthsOfBills = 3;

export const questions = [
  ['need', 'Do you need it now?', 'You need it now', 'You can live without it for now'],
  ['lasts', 'Will it outlast the EMIs?', 'It will outlast the EMIs', 'You may still be paying after it stops being useful'],
  ['backup', 'Do you have 3 months of bills saved?', 'You have a backup if income stops', 'One bad month could mean a missed EMI'],
];

export function costOf(form) {
  const price = positiveAmount(form.price);
  const down = optional(form.down);
  const fees = optional(form.fees);
  const months = wholeMonths(form.months);
  if (down >= price) throw new Error('The amount you pay now must be less than the price.');
  const principal = round(price - down);
  let rate = 0;
  if (form.mode === 'rate') {
    const typed = String(form.rate ?? '').trim();
    rate = Number(typed);
    if (!typed || !Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error('Enter yearly interest from 0 to 100.');
  }
  const emi = form.mode === 'rate' ? round(monthlyPayment(principal, rate, months)) : positiveAmount(form.emi);
  if (emi * months < principal - months) throw new Error('These EMIs add up to less than the price. Please check them.');
  const extra = Math.max(0, round(down + emi * months + fees - price));
  return { price, down, fees, months, principal, emi, extra: extra < months && !fees ? 0 : extra, rate: fees < principal ? yearlyRate(principal - fees, emi, months) : null };
}

export function checkEmi(data, form, now = new Date()) {
  const cost = costOf(form);
  const { price, down, months, principal, emi, extra } = cost;
  const { salary, essentials, fun: funNow, emis } = planAmounts(data, now);
  if (!salary) return { ...cost, name: form.name.trim() || 'this', verdict: null };
  // Looks at a normal month ahead, so an EMI that starts next month already counts.
  const running = activeLoans(data, now).filter(loan => !loan.inBills).reduce((total, loan) => total + loan.amount, 0);
  const fun = round(funNow + emis - running);
  const current = emiTotal(data, now);
  const share = { before: Math.round(current / salary * 100), after: Math.round((current + emi) / salary * 100) };
  const daily = { before: Math.max(0, Math.floor(fun / 30)), after: Math.max(0, Math.floor((fun - emi) / 30)) };
  const short = round(Math.max(0, emi - fun));
  const checks = [
    [emi <= fun / 3, short ? `You'd be ${money(short)} short every month` : `Takes ${Math.round(emi / fun * 100)}% of your free money each month`],
    [share.after <= safeShare, `EMIs would be ${share.after}% of your salary. Many lenders suggest staying under ${safeShare}%`],
    [extra <= price * smallExtra, extra ? `Costs ${money(extra)} more than paying today` : 'No extra cost in these numbers'],
    ...questions.map(([key, , yes, no]) => [form[key] === 'yes', form[key] === 'yes' ? yes : no]),
  ].map(([pass, text]) => ({ pass, text }));
  const failed = checks.filter(check => !check.pass).length;
  const verdict = short || share.after > safeShare || failed >= 3 ? 'wait' : failed ? 'think' : 'good';

  const room = Math.floor(Math.min(fun / 3, salary * safeShare / 100 - current));
  const more = room > 0 && emi > room ? Math.ceil((principal - loanFor(room, yearlyRate(principal, emi, months), months)) / 100) * 100 : 0;
  const ending = verdict !== 'good' && activeLoans(data, now).find(loan => loan.left <= 12 && loan.amount >= emi / 2);
  return {
    ...cost, name: form.name.trim() || 'this', verdict, checks, share, daily, short,
    saveMonths: Math.ceil(principal / emi), canSave: emi <= fun,
    payMore: more > 0 && more < principal ? { now: down + more, emi: room } : null,
    waitFor: ending ? { name: ending.name, ends: ending.ends } : null,
    emergency: form.backup !== 'yes' && essentials > 0 ? Math.round(essentials * monthsOfBills) : null,
  };
}

export const verdicts = {
  good: ['Looks fine to buy', 'It passes every check.'],
  think: ['Think before you buy', 'You could manage it, but look at the crosses below.'],
  wait: ['Better to wait', 'This could make your months hard.'],
};

export function emiQuestion(result) {
  const { price, down, emi, months, fees, extra, rate, share, daily, checks } = result;
  const facts = [
    `The price today is ${money(price)}. On EMI I pay ${money(down)} now, then ${money(emi)} for ${months} months${fees ? `, plus ${money(fees)} in fees` : ''}.`,
    `That is ${money(extra)} more than paying today${rate ? `, about ${rate}% interest a year` : ''}.`,
    share && `My EMIs would go from ${share.before}% to ${share.after}% of my salary, and my free money from ${money(daily.before)} to ${money(daily.after)} a day.`,
    checks && `Checks that failed: ${checks.filter(check => !check.pass).map(check => check.text).join('; ') || 'none'}.`,
  ].filter(Boolean);
  return `Should I buy this on EMI: ${result.name}? ${facts.join(' ')} Tell me honestly whether to buy it on EMI, save first or choose something cheaper, and why. Then list the exact questions I should ask the seller about hidden costs.`;
}

export const manageQuestion = 'I already pay the EMIs listed in my data. Suggest a simple plan so I never miss one, which to finish first and why, and what to check before paying any of them early.';
