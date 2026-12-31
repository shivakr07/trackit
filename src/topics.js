export const topics = [
  {
    key: 'money', icon: 'eye-outline', problem: 'I earn, but where does it go?', solution: 'See every payment in one place, and what is really free to spend today.',
    number: '3 in 4', fact: 'people in one study said UPI made them spend more. Tapping a phone doesn\'t feel like handing over cash.',
    how: ['Adds most payments for you from alerts', 'Shows your top spending in red', 'Takes out bills, EMIs and savings before showing what is free'],
    limit: 'A study of 235 people in Indian cities. About half were students.',
    source: ['IIIT Delhi study, September 2024', 'https://arxiv.org/html/2401.09937v3'], action: 'See my spending', screen: 'insights',
  },
  {
    key: 'emi', icon: 'card-outline', problem: 'Should I buy it on EMI?', solution: 'See the real cost and what it does to your month, before you sign.',
    number: '42%', fact: 'of phones sold in India in 2026 are expected to be bought on credit or EMI, up from 35% in 2025.',
    how: ['Checks 6 things and gives a clear answer', 'Shows the extra you pay, even on "no-cost" EMIs', 'Keeps your EMIs out of your free money'],
    limit: 'RBI wrote in 2013 that zero percent interest is "non-existent": the cost is often hidden in fees. Always ask for the full cost.',
    source: ['Counterpoint Research forecast, July 2026', 'https://www.counterpointresearch.com/en/insights/rising-prices-to-push-financing-to-42-percent-of-indias-smartphone-sales-in-2026'], also: ['RBI circular, September 2013', 'https://www.rbi.org.in/scripts/NotificationUser.aspx?Id=8461'], action: 'Open EMIs', screen: 'emis',
  },
  {
    key: 'fraud', icon: 'shield-outline', problem: 'A payment went wrong', solution: 'Know who to call and what to say, with the payment details ready.',
    number: '\u20b91,701 crore', fact: 'was lost to UPI fraud from April to November 2026. That is already more than the whole year before.',
    how: ['Opens 1930, the government fraud helpline', 'Puts the amount, time and reference in one place', 'Covers fraud, wrong person and failed payments'],
    limit: 'Trackit can\'t stop a payment or get money back. Acting quickly gives you a better chance.',
    source: ['Finance ministry figures in Business Standard, December 2026', 'https://www.business-standard.com/finance/personal-finance/upi-fraud-losses-rising-common-upi-scams-prevention-rbi-rules-compensation-126122401351_1.html'], action: 'Get help', sheet: 'problem',
  },
  {
    key: 'family', icon: 'people-circle-outline', problem: 'Would my family find my money?', solution: 'A private list of your accounts and policies, to share when you choose.',
    number: '\u20b986,917 crore', fact: 'of unclaimed bank money was with RBI on 30 June 2026.',
    how: ['Lists each bank, policy and fund in one place', 'Shows where a nominee is missing', 'Never asks for full numbers or passwords'],
    limit: 'It isn\'t a will or a nomination. To search for forgotten money, use the government site unclaimedassetsportal.in.',
    source: ['Finance ministry figures in Business Standard, August 2026', 'https://www.business-standard.com/finance/news/86-917-cr-in-unclaimed-deposits-with-rbi-fund-finmin-tells-parliament-126081101859_1.html'], action: 'Open my list', screen: 'family',
  },
];
