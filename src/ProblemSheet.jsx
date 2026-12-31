import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { fullAmount } from './group.js';
import { detailsText, paymentDetails, problems, rulesChecked } from './help.js';
import { money } from './domain.js';
import { useTheme } from './theme.js';
import { Button, Card, Row, Sheet, Txt, styles } from './ui.jsx';

function Details({ item, all }) {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const details = paymentDetails(all, item);
  const copy = async () => { try { await Clipboard.setStringAsync(detailsText(details)); setCopied(true); } catch { setCopied(false); } };
  return (
    <Card style={{ gap: 6, marginBottom: 16 }}>
      <Txt size="strong">Details to keep ready</Txt>
      {details.map(([label, value]) => <View key={label} style={[styles.inline, { alignItems: 'flex-start' }]}><Txt size="small" color={theme.muted} style={{ width: 100 }}>{label}</Txt><Txt size="small" selectable style={styles.grow}>{value}</Txt></View>)}
      <Button kind="secondary" icon="copy-outline" style={{ marginTop: 6 }} onPress={copy}>{copied ? 'Copied' : 'Copy details'}</Button>
    </Card>
  );
}

export default function ProblemSheet({ item: given, about: chosen, all, onClose }) {
  const theme = useTheme();
  const [kind, setKind] = useState(chosen || null);
  const [item, setItem] = useState(given || null);
  const [error, setError] = useState('');
  const visit = url => Linking.openURL(url).catch(() => setError(`Couldn't open ${url.replace('tel:', '')}. Please do it yourself.`));
  if (!kind) {
    const choices = Object.entries(problems).filter(([key]) => key !== 'emi');
    return (
      <Sheet visible title="What went wrong?" onClose={onClose}>
        {choices.map(([key, problem], index) => <Row key={key} last={index === choices.length - 1} leading={<Ionicons name={problem.icon} size={21} color={theme.ink} />} title={problem.title} detail={problem.detail} trailing={<Ionicons name="chevron-forward" size={20} color={theme.faint} />} onPress={() => setKind(key)} label={problem.title} />)}
      </Sheet>
    );
  }
  const problem = problems[kind];
  const recent = kind === 'emi' || item ? [] : all.transactions.filter(({ type }) => type === 'debit').sort((first, second) => second.transaction_date - first.transaction_date).slice(0, 4);
  const [source, url] = problem.source;
  return (
    <Sheet visible title={problem.title} onClose={onClose} footer={chosen ? null : <Button kind="plain" onPress={() => setKind(null)}>Back</Button>}>
      {problem.steps.map(([title, detail, link, action], index) => (
        <View key={title} style={[styles.inline, { alignItems: 'flex-start', marginBottom: 16 }]}>
          <Txt size="heading" color={theme.muted} style={{ width: 22 }}>{index + 1}</Txt>
          <View style={styles.grow}>
            <Txt size="heading">{title}</Txt>
            {detail !== '' && <Txt color={theme.muted}>{detail}</Txt>}
            {link && <Button kind={link === 'tel:1930' && index === 0 ? 'primary' : 'secondary'} icon={link.startsWith('tel:') ? 'call-outline' : 'open-outline'} style={{ marginTop: 8 }} onPress={() => visit(link)}>{action}</Button>}
          </View>
        </View>
      ))}
      {item && kind !== 'emi' && <Details item={item} all={all} />}
      {recent.length > 0 && (
        <View style={{ marginBottom: 16 }}>
          <Txt size="strong">Which payment was it?</Txt>
          {recent.map((payment, index) => <Row key={payment.id} last={index === recent.length - 1} title={payment.merchant_name} detail={new Date(payment.transaction_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} trailing={money(fullAmount(payment))} onPress={() => setItem(payment)} label={`Choose ${payment.merchant_name}`} />)}
        </View>
      )}
      <Txt>{problem.note}</Txt>
      {kind !== 'emi' && <Txt color={theme.red} style={{ marginTop: 10 }}>Never share your PIN or OTP, even with someone who says they can get your money back.</Txt>}
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginTop: 10 }}>{error}</Txt>}
      <Button kind="plain" icon="open-outline" style={{ marginTop: 8 }} onPress={() => visit(url)}>{source}</Button>
      <Txt size="small" color={theme.muted} style={{ textAlign: 'center' }}>Checked on {rulesChecked}. Rules can change.</Txt>
    </Sheet>
  );
}
