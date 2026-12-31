import React from 'react';
import { View } from 'react-native';
import { AskButtons } from '../AskAi.jsx';
import { money } from '../domain.js';
import { activeLoans, dueSoon, emiTotal, safeShare } from '../emi.js';
import { manageQuestion } from '../emiCheck.js';
import { buildPrompt } from '../prompt.js';
import { useTheme } from '../theme.js';
import { Button, Card, Progress, Row, Section, Txt, styles } from '../ui.jsx';

const dayText = time => new Date(time).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export function DueCard({ app }) {
  const theme = useTheme();
  const loans = dueSoon(app.data);
  if (!loans.length) return null;
  return (
    <Card style={{ gap: 4, marginBottom: 14 }}>
      {loans.map(loan => <View key={loan.id} style={[styles.inline, { justifyContent: 'space-between' }]}><Txt size="strong" style={styles.grow}>{loan.name} EMI on {dayText(loan.next)}</Txt><Txt size="strong">{money(loan.amount)}</Txt></View>)}
      <Txt size="small" color={theme.muted}>Keep this in your bank so the EMI doesn't bounce.</Txt>
    </Card>
  );
}

export default function Emis({ app }) {
  const theme = useTheme();
  const { data, open } = app;
  const loans = activeLoans(data);
  const total = emiTotal(data);
  const salary = data.settings.monthlyIncome;
  const share = salary ? Math.round(total / salary * 100) : null;
  return (
    <>
      <Card style={{ gap: 6 }}>
        <Txt size="heading">Thinking of buying on EMI?</Txt>
        <Txt color={theme.muted}>See the real cost and how your month changes.</Txt>
        <Button style={{ marginTop: 8 }} onPress={() => open('emicheck')}>Check before you buy</Button>
      </Card>
      <Section title="Your EMIs" action={loans.length > 0 && <Txt size="strong">{money(total)} a month</Txt>}>
        {loans.length > 0 && share !== null && (
          <View style={{ gap: 8, marginBottom: 6 }}>
            <Progress value={share} color={share > safeShare ? theme.red : theme.accent} />
            <Txt size="small" color={share > safeShare ? theme.red : theme.muted}>{share}% of your salary. Many lenders suggest staying under {safeShare}%.</Txt>
          </View>
        )}
        {loans.map((loan, index) => <Row key={loan.id} last={index === loans.length - 1} title={loan.name} detail={`Next ${dayText(loan.next)} · ${loan.left} left`} trailing={money(loan.amount)} onPress={() => open('loan', { loan })} label={`Edit ${loan.name} EMI`} />)}
        {!loans.length && <Txt color={theme.muted} style={{ marginBottom: 12 }}>Add an EMI once, and that money won't show as free to spend.</Txt>}
        <Button kind="secondary" icon="add" style={{ marginTop: 8 }} onPress={() => open('loan')}>Add an EMI</Button>
        {loans.length > 0 && <Button kind="plain" onPress={() => open('problem', { about: 'emi' })}>Can't pay one this month?</Button>}
      </Section>
      {loans.length > 0 && (
        <Section title="Ask AI how to manage them">
          <Txt size="small" color={theme.muted} style={{ marginBottom: 10 }}>Copies your EMIs, plan and recent payments, without names. Paste them in the chat.</Txt>
          <View style={{ gap: 10 }}><AskButtons getPrompt={() => buildPrompt(data, manageQuestion, false)} /></View>
        </Section>
      )}
    </>
  );
}
