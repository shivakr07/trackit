import React from 'react';
import { Pressable, View } from 'react-native';
import { setSetting } from '../actions.js';
import { counted } from '../counting.js';
import { money, monthSummary } from '../domain.js';
import { FriendNudge } from '../Friends.jsx';
import { periodForPlan, plannedFor, rangeOf, spentFor } from '../periods.js';
import { useTheme } from '../theme.js';
import { dayText } from '../tracking.js';
import { Button, Card, IconButton, Progress, Section, Txt, styles } from '../ui.jsx';
import { DueCard } from './Emis.jsx';
import { CaptureCard, TransactionList } from './shared.jsx';

function leftText(data, daily) {
  const period = data.settings.planPeriod || 'month';
  const days = daily.daysLeft === 1 ? 'last day' : `${daily.daysLeft} days to go`;
  if (period === 'month') return `${money(daily.monthLeft)} left this month, ${days}`;
  const range = rangeOf(periodForPlan[period]);
  return `${money(Math.floor(Math.max(0, plannedFor(data, 'fun', range) - spentFor(data, 'fun', range))))} left in this ${period}'s plan`;
}

function Today({ data, daily, onPress }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Free to spend today, ${money(daily.left)}. See details`} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      <Txt size="small" color={theme.muted}>Free to spend today</Txt>
      <Txt size="display" adjustsFontSizeToFit numberOfLines={1} style={{ marginTop: 4, marginBottom: 14 }}>{money(daily.left)}</Txt>
      <Progress value={daily.allowance ? daily.left / daily.allowance * 100 : 0} />
      <Txt size="small" color={theme.muted} style={{ marginTop: 10 }}>{leftText(data, daily)}</Txt>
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
  const waiting = data.settings.startDate > Date.now();
  const totals = counted(data);
  const month = monthSummary(totals.transactions);
  const recent = [...data.transactions].sort((first, second) => second.transaction_date - first.transaction_date).slice(0, 5);
  return (
    <>
      <Card style={{ backgroundColor: theme.glass, borderColor: theme.glassLine, padding: 20, marginBottom: 14 }}>
        {daily ? <Today data={totals} daily={daily} onPress={() => open('daily', { details: true })} /> : waiting ? (
          <>
            <Txt size="small" color={theme.muted}>Tracking starts</Txt>
            <Txt size="title" style={{ marginTop: 4, marginBottom: 16 }}>{dayText(data.settings.startDate)}</Txt>
            <Button kind="secondary" onPress={() => open('start')}>Change date</Button>
          </>
        ) : (
          <>
            <Txt size="title">Money comes in. Where does it go?</Txt>
            <Txt color={theme.muted} style={{ marginTop: 4, marginBottom: 18 }}>Trackit keeps bills, EMIs and savings aside, then shows what's free to spend each day.</Txt>
            <Button onPress={() => open('profile')}>Get started</Button>
          </>
        )}
        <View style={[styles.inline, { borderTopWidth: 1, borderColor: theme.line, marginTop: 20, paddingTop: 16 }]}>
          <Figure label="Spent" value={month.spending} />
          <Figure label="Income" value={month.income} />
          <Figure label="Left over" value={month.saved} color={month.saved < 0 ? theme.red : theme.ink} />
        </View>
      </Card>
      <CaptureCard app={app} />
      <DueCard app={app} />
      {data.settings.onboardingDone && !data.settings.exploreSeen && (
        <Card style={[styles.inline, { marginBottom: 14, paddingRight: 4 }]}>
          <Txt size="strong" style={styles.grow}>New: EMIs, fraud help and a family list</Txt>
          <Button kind="secondary" onPress={() => { app.run(current => setSetting(current, 'exploreSeen', true)); go('explore'); }}>Explore</Button>
          <IconButton icon="close" label="Hide what's new" onPress={() => app.run(current => setSetting(current, 'exploreSeen', true))} />
        </Card>
      )}
      <FriendNudge app={app} />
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
