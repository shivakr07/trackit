const amountText = String.raw`([\d,]*\d(?:\.\d{1,2})?)`;
const currencyAmount = new RegExp(String.raw`(?:rs\.?|inr|₹)\s*${amountText}`, 'i');
const bareAmount = new RegExp(String.raw`\b(?:debited|credited)\s+(?:by|for|with)\s+${amountText}`, 'i');
const balance = /(?:(?:avl|avbl|available|closing|remaining|total|updated)\.?\s*)?\b(?:bal(?:ance)?|limit|lmt)\b[\s.:]*(?:is\s*)?(?:rs\.?|inr|₹)?\s*[\d,]+(?:\.\d+)?/gi;
const notCompleted = /\b(?:otp|one.time password|verification code|failed|declined|unsuccessful|reversed soon|requested|requesting|payment request|collect request|will be|due (?:on|date|by)|is due|overdue|scheduled|reminder|offer|eligible|pre.?approved|convert|loans?|win|won|winners?|winnings?|lottery|prizes?|jackpot|lucky draw)\b/i;
// A shop or card confirming it got the money; the bank's own alert already covers the payment.
const receipt = /\breceived your payment\b|\bthank(?:s| you) for (?:your |the )?payment\b|\bpayment\b(?!.*\bfrom\b).{0,40}\breceived (?:towards|against|for|on (?:your )?(?:[a-z]+ ){0,2}card)\b/i;
const cardBill = /\b(?:towards|to)\s+(?:(?!using|via|with|from|by|on)[a-z]+\s+){0,3}credit card\b|\bcard\s+(?:bill|dues|outstanding)\b/i;
const ownMove = /\b(?:self.transfer|to self|(?:your )?own (?:a\/?c|acct|account))\b/i;
const returnedMoney = /\b(?:refund(?:ed)?|reversed|reversal)\b/i;
const reference = /\b(?:upi|imps|rrn|utr|ref|txn)[a-z]*(?:[\s.:#/-]+(?:ref|no|id|number|is|p2[am]|dr|cr|txn|transaction)[a-z]*)*[\s.:#/-]*(\d{12})\b/i;

const debitWords = /\b(?:debited|spent|paid|withdrawn|sent|purchase|transferred)\b/i;
const creditWords = /\b(?:credited|received|refund(?:ed)?|deposited)\b/i;
const paidToUser = /\b(?:paid|sent|transferred)\s+(?:you\b|to you\b)/i;

const name = String.raw`([a-z0-9][a-z0-9&@'._ *-]*?)`;
const nameEnd = String.raw`(?=\s+(?:on|via|using|ref(?:no)?|upi|from|with|through|for|avl|bal|is|has|successfully|dated)\b|\s*[.;,:()!]|\s*$)`;
const debitNames = [
  new RegExp(String.raw`;\s*${name}\s+credited\b`, 'i'),
  new RegExp(String.raw`\b(?:trf to|paid to|sent to|credited to|to|at|towards)\s+(?:vpa\s+)?${name}${nameEnd}`, 'gi'),
  new RegExp(String.raw`\bupi\/(?:p2[am]\/)?\d+\/([a-z0-9][a-z0-9 .&-]*)`, 'i'),
];
const creditNames = [
  new RegExp(String.raw`(?:^|[.:]\s*)${name}\s+(?:has\s+)?(?:paid|sent)\s+you\b`, 'i'),
  new RegExp(String.raw`\b(?:from|by)\s+(?:vpa\s+)?${name}${nameEnd}`, 'gi'),
];
const ownAccount = /^(?:your|you|a\/?c|acct?|account|bank|vpa|upi|rs|inr|\d+$|x+\d+)\b|\bbank\b.*\b(?:a|ac|acct)\b/i;

function findName(text, patterns) {
  for (const pattern of patterns) {
    const matches = pattern.global ? [...text.matchAll(pattern)] : [text.match(pattern)].filter(Boolean);
    for (const match of matches) {
      const value = match[1].trim();
      if (value.length > 1 && !ownAccount.test(value)) return value.slice(0, 60);
    }
  }
  return null;
}

function directionOf(text) {
  if (paidToUser.test(text) || returnedMoney.test(text)) return 'credit';
  const debit = text.search(debitWords);
  const credit = text.search(creditWords);
  if (debit < 0 && credit < 0) return null;
  // Banks often write "debited ... and credited to <shop>", so the first word decides.
  return credit < 0 || (debit >= 0 && debit < credit) ? 'debit' : 'credit';
}

export function readPayment(message) {
  const text = String(message ?? '').replace(/\s+/g, ' ').trim();
  if (!text || notCompleted.test(text) || receipt.test(text)) return null;
  const type = directionOf(text);
  if (!type) return null;
  const withoutBalance = text.replace(balance, ' ');
  const match = withoutBalance.match(currencyAmount) || withoutBalance.match(bareAmount);
  const amount = match ? Number(match[1].replaceAll(',', '')) : 0;
  if (!(amount > 0 && amount < 100000000)) return null;
  const own = ownMove.test(text) || (cardBill.test(text) && !/\b(?:spent|purchase)\b/i.test(text));
  const hint = type === 'credit' && returnedMoney.test(text) ? 'back' : own ? 'own' : null;
  const ref = text.match(reference)?.[1];
  return {
    amount, type, ...(hint && { hint }), ...(ref && { ref }),
    merchant: findName(text, type === 'debit' ? debitNames : creditNames),
    paymentMode: /\bupi\b|@/i.test(text) ? 'UPI' : /\bcard\b/i.test(text) ? 'Card' : /\batm\b|withdrawn/i.test(text) ? 'Cash' : 'Bank',
  };
}
