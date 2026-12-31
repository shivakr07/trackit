import { generateId } from './domain.js';

export const familyKinds = [
  ['bank', 'Bank account', 'business-outline'], ['deposit', 'Fixed deposit', 'lock-closed-outline'], ['insurance', 'Insurance', 'umbrella-outline'],
  ['invest', 'Mutual fund or shares', 'trending-up-outline'], ['pension', 'PF or pension', 'briefcase-outline'], ['loan', 'Loan', 'receipt-outline'], ['other', 'Something else', 'document-outline'],
];
export const nomineeText = { yes: 'Nominee added', no: 'No nominee yet', unsure: 'Nominee not checked' };
const year = 365 * 24 * 60 * 60 * 1000;
const kindName = kind => familyKinds.find(([key]) => key === kind)?.[1] || 'Something else';

// Long runs of digits are probably a full account, card or policy number, or a phone number used as a login.
const hasLongNumber = text => /\d{6,}/.test(String(text).replace(/[\s-]/g, ''));

export function saveFamilyItem(data, { id, kind, name, last4, nominee, place }, now = Date.now()) {
  const item = { id: id || generateId(), kind, name: String(name).trim().slice(0, 60), last4: String(last4 ?? '').trim(), nominee, place: String(place ?? '').trim().slice(0, 120) };
  if (!item.name) throw new Error('Enter the bank or company name.');
  if (item.last4 && !/^[a-z0-9]{1,4}$/i.test(item.last4)) throw new Error('Enter only the last 4 digits.');
  if (hasLongNumber(item.name) || hasLongNumber(item.place)) throw new Error('Leave out full numbers. The last 4 digits are enough.');
  if (/\b(?:pin|otp|cvv|password|passcode)\b/i.test(`${item.name} ${item.place}`)) throw new Error('Never save a PIN or password here.');
  const family = data.family || [];
  return { ...data, family: id ? family.map(entry => entry.id === id ? item : entry) : [...family, item], settings: { ...data.settings, familyCheckedAt: now } };
}

export const removeFamilyItem = (data, id) => ({ ...data, family: data.family.filter(item => item.id !== id) });
export const familyNeedsCheck = (data, now = Date.now()) => (data.family || []).length > 0 && now - (data.settings.familyCheckedAt || 0) >= year;

export function familyText(items, now = new Date()) {
  const lines = items.map(({ kind, name, last4, nominee, place }) => `- ${kindName(kind)}: ${name}${last4 ? `, ending ${last4}` : ''}. ${nomineeText[nominee]}.${place ? ` Papers: ${place}.` : ''}`);
  return `Our accounts and policies, ${now.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}\n\n${lines.join('\n')}\n\nTo claim, contact each bank or company. To search for forgotten money, use the government site www.unclaimedassetsportal.in. Never pay an agent or share an OTP.`;
}
