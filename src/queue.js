import { generateId, guessCategory } from './domain.js';
import { readPayment } from './messages.js';

const samePaymentWindow = 10 * 60 * 1000;
const rememberFor = 90 * 24 * 60 * 60 * 1000;
const paymentApps = {
  'com.google.android.apps.nbu.paisa.user': 'Google Pay', 'com.phonepe.app': 'PhonePe', 'net.one97.paytm': 'Paytm',
  'in.org.npci.upiapp': 'BHIM', 'com.dreamplug.androidapp': 'CRED', 'in.amazon.mShop.android.shopping': 'Amazon Pay',
};
const sourceName = source => paymentApps[source] || 'Bank message';

export function ingest(data, captures, now = Date.now()) {
  const queue = [...data.queue];
  const seen = data.seen.filter(item => item.date > now - rememberFor);
  for (const capture of [...captures].sort((first, second) => first.postedAt - second.postedAt)) {
    if (seen.some(item => item.captureIds.includes(capture.id))) continue;
    const payment = readPayment(capture.text);
    if (!payment) continue;
    const source = sourceName(capture.source);
    // A payment app and the bank both announce one payment; two alerts from one source are two payments.
    const index = seen.findIndex(item => item.amount === payment.amount && item.type === payment.type
      && Math.abs(item.date - capture.postedAt) <= samePaymentWindow && !item.sources.includes(source));
    if (index >= 0) {
      const known = seen[index];
      seen[index] = { ...known, sources: [...known.sources, source], captureIds: [...known.captureIds, capture.id] };
      const waiting = queue.findIndex(item => item.id === known.id);
      if (waiting >= 0 && !queue[waiting].merchant && payment.merchant) {
        queue[waiting] = { ...queue[waiting], merchant: payment.merchant, categoryId: guessCategory(payment.merchant, payment.type).id };
      }
      continue;
    }
    const id = generateId();
    seen.push({ id, amount: payment.amount, type: payment.type, date: capture.postedAt, sources: [source], captureIds: [capture.id] });
    queue.push({ id, ...payment, source, date: capture.postedAt, categoryId: guessCategory(payment.merchant, payment.type).id });
  }
  return { ...data, queue, seen };
}
