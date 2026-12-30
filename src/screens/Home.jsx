import React from 'react';
import { Pressable, View } from 'react-native';
import { money, monthSummary } from '../domain.js';
import { useTheme } from '../theme.js';
import { Button, Card, Progress, Section, Txt, styles } from '../ui.jsx';
import { CaptureCard, TransactionList } from './shared.jsx';

function Today({ daily, onPress }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Free to spend today, ${money(daily.left)}. See details`} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      <Txt size="small" color={theme.muted}>Free to spend today</Txt>
      <Txt size="display" adjustsFontSizeToFit numberOfLines={1} style={{ marginTop: 4, marginBottom: 14 }}>{money(daily.left)}</Txt>
      <Progress value={daily.allowance ? daily.left / daily.allowance * 100 : 0} />
      <Txt size="small" color={theme.muted} style={{ marginTop: 10 }}>{daily.daysLeft === 1 ? 'Last day of the month' : `${daily.daysLeft} days left this month`}</Txt>
    </Pressable>
  );
}

function Figure({ label, value, color }) {
  const theme = useTheme();
  return (
    <View style={styles.grow}>
      <Txt size="small" color={theme.muted}>{label}</Txt>
      <Txt size="strong" color={color} adjustsFontSizeToFit numberOfLines={1}>{money(value)}</Txt>
    </View>
  );
}

export default function Home({ app }) {
  const theme = useTheme();
  const { data, open, go, daily } = app;
  const month = monthSummary(data.transactions);
  const recent = [...data.transactions].sort((first, second) => second.transaction_date - first.transaction_date).slice(0, 5);
  return (
    <>
      <Card style={{ backgroundColor: theme.glass, borderColor: theme.glassLine, padding: 20, marginBottom: 14 }}>
        {daily ? <Today daily={daily} onPress={() => open('daily', { details: true })} /> : (
          <>
            <Txt size="title">Set up your month</Txt>
            <Txt color={theme.muted} style={{ marginTop: 4, marginBottom: 18 }}>See what you can spend each day.</Txt>
            <Button onPress={() => open('profile')}>Get started</Button>
          </>
        )}
        <View style={[styles.inline, { borderTopWidth: 1, borderColor: theme.line, marginTop: 20, paddingTop: 16 }]}>
          <Figure label="Spent" value={month.spending} />
          <Figure label="Income" value={month.income} />
          <Figure label="Left over" value={month.saved} color={month.saved < 0 ? theme.red : theme.ink} />
        </View>
      </Card>
      <CaptureCard capture={app.capture} go={go} open={open} />
      {data.queue.length > 0 && (
        <Card style={[styles.inline, { marginBottom: 14 }]}>
          <Txt size="strong" style={styles.grow}>{data.queue.length === 1 ? '1 payment to sort' : `${data.queue.length} payments to sort`}</Txt>
          <Button onPress={() => open('review')}>Sort now</Button>
        </Card>
      )}
      <Section title="Recent" action={<Button kind="plain" style={{ paddingHorizontal: 2 }} onPress={() => go('activity')}>See all</Button>}>
        <TransactionList items={recent} open={open} emptyText="No transactions yet" />
      </Section>
    </>
  );
}
