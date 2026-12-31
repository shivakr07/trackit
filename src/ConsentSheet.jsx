import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import paymentListener from '../modules/payment-listener';
import { useTheme } from './theme.js';
import { Button, Row, Sheet, Txt } from './ui.jsx';

const points = [
  ['notifications-outline', 'What it reads', 'Alerts from payment apps and your messages app'],
  ['alert-circle-outline', 'Keep notifications on', 'In Google Pay, PhonePe, Paytm, BHIM, CRED and Amazon Pay. If they\'re off, Trackit can miss payments.'],
  ['receipt-outline', 'What it keeps', 'Amount, shop or person, date, and spent or received'],
  ['close-circle-outline', 'What it skips', 'Loan and prize alerts, as many are spam. Add real ones yourself.'],
  ['phone-portrait-outline', 'Where it stays', 'On this phone. It isn\'t sent to anyone.'],
  ['toggle-outline', 'Your choice', 'Turn it off any time in Android settings'],
];

export default function ConsentSheet({ onClose }) {
  const theme = useTheme();
  const agree = () => {
    paymentListener.giveConsent();
    onClose();
    paymentListener.openSettings();
  };
  return (
    <Sheet visible title="Allow Trackit to read payment alerts?" onClose={onClose} footer={<View style={{ gap: 4 }}><Button onPress={agree}>I agree</Button><Button kind="plain" onPress={onClose}>Not now</Button></View>}>
      <Txt style={{ marginBottom: 8 }}>Trackit collects payment details from your notifications to add your spending automatically, even when the app is closed or not in use.</Txt>
      {points.map(([icon, title, detail]) => <Row key={title} leading={<Ionicons name={icon} size={21} color={theme.ink} />} title={title} detail={detail} />)}
      <Txt size="small" color={theme.muted} style={{ marginTop: 12 }}>Android's next screen gives access to all notifications. Trackit ignores the rest.</Txt>
    </Sheet>
  );
}
