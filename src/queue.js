import { refreshSuggestions } from './categories.js';
import { generateId } from './domain.js';
import { readPayment } from './messages.js';

const minute = 60 * 1000;
const samePaymentWindow = 10 * minute;
const sameNameWindow = 120 * minute;
const askWindow = 24 * 60 * minute;
const repeatWindow = 2 * minute;
const rememberFor = 90 * 24 * 60 * minute;
const paymentApps = {
  'com.google.android.apps.nbu.paisa.user': 'Google Pay', 'com.phonepe.app': 'PhonePe', 'net.one97.paytm': 'Paytm',
  'in.org.npci.upiapp': 'BHIM', 'com.dreamplug.androidapp': 'CRED', 'in.amazon.mShop.android.shopping': 'Amazon Pay',
};
const bank = 'Bank message';
const sourceName = source => paymentApps[source] || bank;

const commonWords = ['the', 'shop', 'store', 'stores', 'upi', 'bank', 'mrs', 'ltd', 'pvt', 'india', 'payment'];
const wordsOf = name => String(name ?? '').toLowerCase().split('@')[0].split(/[^a-z0-9]+/).filter(word => word.length > 2 && !commonWords.includes(word));
const alike = (first, second) => { const words = wordsOf(second); return wordsOf(first).some(word => words.includes(word)); };
const dayOf = time => new Date(time).toDateString();

// Same payment for sure, or a "twin" the user should decide on.
function compare(data, seen, payment, source, date) {
  const equal = seen.map((item, index) => ({ item, index, gap: Math.abs(item.date - date) })).filter(({ item }) => item.amount === payment.amount && item.type === payment.type);
  const byRef = payment.ref && equal.find(({ item }) => item.ref === payment.ref);
  if (byRef) return { same: byRef.index };
  const open = equal.filter(({ item }) => !(item.ref && payment.ref)).sort((first, second) => first.gap - second.gap);
  // One payment is announced by at most one payment app and one bank, and an app never announces a cash withdrawal.
  const partners = open.filter(({ item }) => item.sources.every(name => (name === bank) !== (source === bank)) && !item.cash && payment.paymentMode !== 'Cash');
  const match = partners.find(({ item, gap }) => gap <= sameNameWindow && alike(item.name, payment.merchant)) || partners.find(({ gap }) => gap <= samePaymentWindow);
  if (match) return { same: match.index };
  const manual = data.transactions.find(item => item.payment_mode === 'manual' && item.type === payment.type && (item.group_total ?? item.amount) === payment.amount
    && (dayOf(item.transaction_date) === dayOf(date) || Math.abs(item.transaction_date - date) <= askWindow / 2) && !seen.some(known => known.sameAs === item.id));
  if (manual) return { twin: { manual: manual.id, name: manual.merchant_name, source: 'Added by you', date: manual.transaction_date } };
  const doubt = partners.find(({ gap }) => gap <= askWindow)
    || open.find(({ item, gap }) => gap <= repeatWindow && item.sources.includes(source) && (!item.name || !payment.merchant || alike(item.name, payment.merchant)));
  return doubt ? { twin: { seen: doubt.item.id, name: doubt.item.name || 'Payment', source: doubt.item.sources[0], date: doubt.item.date } } : {};
}

export function ingest(data, captures, now = Date.now()) {
  const queue = [...data.queue];
  const seen = data.seen.filter(item => item.date > now - rememberFor);
  for (const capture of [...captures].sort((first, second) => first.postedAt - second.postedAt)) {
    if (capture.postedAt < (data.settings.startDate || 0) || seen.some(item => item.captureIds.includes(capture.id))) continue;
    const payment = readPayment(capture.text);
    if (!payment) continue;
    const source = sourceName(capture.source);
    const { same, twin } = compare(data, seen, payment, source, capture.postedAt);
    if (same !== undefined) {
      const known = seen[same];
      seen[same] = { ...known, sources: [...new Set([...known.sources, source])], captureIds: [...known.captureIds, capture.id], name: known.name || payment.merchant, ...(payment.ref && { ref: payment.ref }) };
      const waiting = queue.findIndex(item => item.id === known.id);
      if (waiting >= 0) {
        const { twin: doubt, ...item } = queue[waiting];
        // A second alert of its own proves this payment is separate, unless the user may have typed it in.
        queue[waiting] = { ...item, merchant: item.merchant || payment.merchant, ...((item.hint || payment.hint) && { hint: item.hint || payment.hint }), ...(doubt?.manual && { twin: doubt }) };
      }
      continue;
    }
    const id = generateId();
    const { ref, ...details } = payment;
    const item = { id, ...details, source, date: capture.postedAt, ...(twin && { twin }) };
    // Money leaving and arriving under one bank reference is a move between own accounts, or a payment that was sent back.
    const other = ref && seen.find(known => known.ref === ref && known.type !== payment.type && known.amount === payment.amount);
    if (other) {
      const waiting = queue.findIndex(known => known.id === other.id);
      const sorted = data.transactions.find(known => known.seen_id === other.id);
      if (waiting >= 0) queue[waiting] = { ...queue[waiting], hint: 'own' };
      if (waiting < 0 && sorted && payment.type === 'credit') item.refundOf = sorted.id;
      else item.hint = 'own';
    }
    seen.push({ id, amount: payment.amount, type: payment.type, date: capture.postedAt, sources: [source], captureIds: [capture.id], name: payment.merchant, ...(ref && { ref }), ...(payment.paymentMode === 'Cash' && { cash: true }) });
    queue.push(item);
  }
  return refreshSuggestions({ ...data, queue, seen });
}

export function resolveTwin(data, id, same) {
  const { twin, ...item } = data.queue.find(candidate => candidate.id === id);
  if (!same) return { ...data, queue: data.queue.map(candidate => candidate.id === id ? item : candidate) };
  const extra = data.seen.find(known => known.id === id);
  const queue = data.queue.filter(candidate => candidate.id !== id);
  if (twin.manual) return { ...data, queue, seen: data.seen.map(known => known.id === id ? { ...known, sameAs: twin.manual } : known) };
  const original = data.seen.some(known => known.id === twin.seen);
  if (!extra || !original) return { ...data, queue };
  return {
    ...data, queue, seen: data.seen.filter(known => known.id !== id).map(known => known.id !== twin.seen ? known : {
      ...known, sources: [...new Set([...known.sources, ...extra.sources])], captureIds: [...known.captureIds, ...extra.captureIds], ...((known.ref || extra.ref) && { ref: known.ref || extra.ref }),
    }),
  };
}
