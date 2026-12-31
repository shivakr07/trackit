import { fullAmount } from './group.js';
import { money } from './domain.js';

export const rulesChecked = '31 December 2026';

export const problems = {
  cheated: {
    title: 'I was cheated', detail: 'Fraud, or a payment I didn\'t make', icon: 'warning-outline',
    steps: [
      ['Call 1930 now', 'The government helpline for money fraud. Sooner is better.', 'tel:1930', 'Call 1930'],
      ['Tell your bank', 'Use the number on your card or in the bank\'s app, not one from a web search.'],
      ['File a complaint', 'On the government cyber crime site. Save the complaint number.', 'https://cybercrime.gov.in', 'Open the site'],
    ],
    note: 'Report to both your bank and 1930 within 5 days. For payments from 1 January 2027, RBI rules can return money in some cases, but not all.',
    source: ['RBI rules, June 2026', 'https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13543'],
  },
  wrong: {
    title: 'I paid the wrong person', detail: 'Wrong number, UPI ID or amount', icon: 'swap-horizontal-outline',
    steps: [
      ['Tell your bank now', 'Ask them to raise a wrong transfer complaint, and save its number.'],
      ['Report it in your UPI app', 'Open the payment there and choose Help.'],
      ['Ask them to return it', 'If you can reach the person, ask politely.'],
      ['Call 1930 if they refuse or it looks like fraud', '', 'tel:1930', 'Call 1930'],
    ],
    note: 'Getting it back isn\'t guaranteed. If your bank hasn\'t solved it in 30 days, complain free at cms.rbi.org.in.',
    source: ['NPCI UPI help', 'https://www.upihelp.npci.org.in/'],
  },
  failed: {
    title: 'Money left, but it failed', detail: 'The other side didn\'t get it', icon: 'time-outline',
    steps: [
      ['Wait for it to come back', 'By the next day if you paid a person, or within 5 days if you paid a shop.'],
      ['Still missing?', 'Report it in your UPI app and to your bank. Save the complaint number.'],
      ['No answer in 30 days?', 'Complain free to the RBI Ombudsman.', 'https://cms.rbi.org.in', 'Open the site'],
    ],
    note: 'After those limits, RBI rules add \u20b9100 for each day of delay.',
    source: ['RBI rules, December 2026', 'https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13807'],
  },
  emi: {
    title: 'Can\'t pay an EMI?', detail: '', icon: 'card-outline',
    steps: [
      ['Talk to your lender early', 'Call before the due date. A missed EMI can add charges and hurt your credit score.'],
      ['Ask for your options in writing', 'For example, a new date or smaller EMIs. They don\'t have to agree.'],
      ['Don\'t take a new loan to pay this one', 'It usually makes next month harder.'],
      ['Treated badly?', 'Complain to the lender first. If it isn\'t solved in 30 days, go to the RBI Ombudsman for free.', 'https://cms.rbi.org.in', 'Open the site'],
    ],
    note: 'From 1 January 2027, recovery staff may call or visit only from 8 am to 7 pm, and may not threaten you or your family.',
    source: ['RBI rules, August 2026', 'https://www.rbi.org.in/scripts/NotificationUser.aspx?Id=13672'],
  },
};

export function paymentDetails(data, item) {
  const known = data.seen.find(({ id }) => id === item.seen_id);
  return [
    ['Amount', money(fullAmount(item))],
    ['When', new Date(item.transaction_date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })],
    ['Paid to', item.merchant_name],
    ['Paid from', known?.sources.join(', ') || (item.payment_mode === 'manual' ? 'Added by hand' : item.payment_mode)],
    ['UPI reference', known?.ref || 'Find it in your UPI app or bank SMS'],
  ];
}

export const detailsText = details => details.map(([label, value]) => `${label}: ${value}`).join('\n');
