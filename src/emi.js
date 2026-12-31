import { generateId, positiveAmount } from './domain.js';

const cents = value => Math.round(value * 100);
const dayStart = time => new Date(time).setHours(0, 0, 0, 0);
// Guidance used by several Indian lenders, not an official limit.
export const safeShare = 40;

export function monthlyPayment(principal, yearlyRate, months) {
  const rate = yearlyRate / 1200;
  if (!rate) return principal / months;
  const growth = (1 + rate) ** months;
  return principal * rate * growth / (growth - 1);
}

export function loanFor(payment, yearlyRate, months) {
  const rate = yearlyRate / 1200;
  return rate ? payment * (1 - (1 + rate) ** -months) / rate : payment * months;
}

export function yearlyRate(principal, payment, months) {
  if (payment * months <= principal + months) return 0;
  let low = 0;
  let high = 1200;
  for (let step = 0; step < 60; step += 1) {
    const middle = (low + high) / 2;
    if (monthlyPayment(principal, middle, months) < payment) low = middle; else high = middle;
  }
  return Math.round(low * 10) / 10;
}

export function dueDate({ firstDue }, index) {
  const first = new Date(firstDue);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + index + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth() + index, Math.min(first.getDate(), lastDay)).getTime();
}

export function loanStatus(loan, now = new Date()) {
  const today = dayStart(now);
  let paid = 0;
  while (paid < loan.months && dueDate(loan, paid) < today) paid += 1;
  const left = loan.months - paid;
  return { left, next: left ? dueDate(loan, paid) : null, ends: dueDate(loan, loan.months - 1) };
}

export const activeLoans = (data, now = new Date()) => (data.loans || []).map(loan => ({ ...loan, ...loanStatus(loan, now) })).filter(loan => loan.left > 0).sort((first, second) => first.next - second.next);

export const emiTotal = (data, now) => activeLoans(data, now).reduce((total, loan) => total + cents(loan.amount), 0) / 100;

// EMIs falling in this month that the user hasn't already counted in their bills.
export function emisToSetAside(loans = [], now = new Date()) {
  return loans.filter(loan => {
    const first = new Date(loan.firstDue);
    const index = (now.getFullYear() - first.getFullYear()) * 12 + now.getMonth() - first.getMonth();
    return !loan.inBills && index >= 0 && index < loan.months;
  }).reduce((total, loan) => total + cents(loan.amount), 0) / 100;
}

export function dueSoon(data, now = new Date()) {
  const limit = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3).getTime();
  return activeLoans(data, now).filter(loan => loan.next <= limit);
}

// Recognises an EMI leaving the bank, so it counts as a bill and not as free spending.
export const isEmiPayment = (data, { type, amount, date }) => type === 'debit' && (data.loans || []).some(loan => loan.amount === amount
  && Array.from({ length: loan.months }, (_, index) => dueDate(loan, index)).some(due => Math.abs(dayStart(date) - due) <= 5 * 86400000));

export function wholeMonths(value) {
  const months = Number(String(value).trim());
  if (!Number.isInteger(months) || months < 1 || months > 480) throw new Error('Enter the number of months, from 1 to 480.');
  return months;
}

export function saveLoan(data, { id, name, amount, months, firstDue, inBills }, now = new Date()) {
  if (!String(name).trim()) throw new Error('Enter what the EMI is for.');
  if (firstDue < dayStart(now)) throw new Error('Enter the next due date, today or later.');
  const loan = { id: id || generateId(), name: String(name).trim().slice(0, 40), amount: positiveAmount(amount), months: wholeMonths(months), firstDue, inBills: Boolean(inBills) };
  const loans = data.loans || [];
  return { ...data, loans: id ? loans.map(item => item.id === id ? loan : item) : [...loans, loan] };
}

export const removeLoan = (data, id) => ({ ...data, loans: data.loans.filter(loan => loan.id !== id) });
