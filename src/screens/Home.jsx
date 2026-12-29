import React from 'react';
import { View } from 'react-native';
import { bucketNames, money } from '../domain.js';
import { useTheme } from '../theme.js';
import { Button, Card, IconButton, Progress, Section, Txt, styles } from '../ui.jsx';
import { CaptureCard, MonthPicker, TransactionList } from './shared.jsx';

export default function Home({ app }) {
  const theme = useTheme();
  const { data, summary, monthly, date, setDate, open, go, allocation, spent } = app;
  return (
    <>
      <CaptureCard capture={app.capture} />
      {data.queue.length > 0 && (
        <Card style={{ gap: 14, marginBottom: 14 }}>
          <Txt size="heading">{data.queue.length === 1 ? '1 payment to sort' : `${data.queue.length} payments to sort`}</Txt>
          <Button onPress={() => open('review')}>Sort now</Button>
        </Card>
      )}
      {!data.settings.onboardingDone && (
        <Card style={{ gap: 14, marginBottom: 14 }}>
          <Txt size="heading">Set up your month</Txt>
          <Txt color={theme.muted}>Add your salary and choose how to divide it.</Txt>
          <Button onPress={() => open('profile')}>Get started</Button>
        </Card>
      )}
      <MonthPicker date={date} setDate={setDate} />
      <Card>
        <Txt color={theme.muted}>Spent this month</Txt>
        <Txt size="display" adjustsFontSizeToFit numberOfLines={1}>{money(summary.spending)}</Txt>
        <View style={[styles.inline, { marginTop: 14 }]}>
          <View style={styles.grow}>
            <Txt size="small" color={theme.muted}>Income</Txt>
            <Txt size="strong" color={theme.green}>{money(summary.income)}</Txt>
          </View>
          <View style={styles.grow}>
            <Txt size="small" color={theme.muted}>Left over</Txt>
            <Txt size="strong" color={summary.saved < 0 ? theme.red : theme.ink}>{money(summary.saved)}</Txt>
          </View>
        </View>
      </Card>
      <Section title="Buckets" action={<IconButton icon="options-outline" label="Edit buckets" onPress={() => open('profile')} />}>
        <Card style={{ gap: 20 }}>
          {Object.entries(bucketNames).map(([type, name]) => {
            const limit = allocation(type);
            const used = spent(type);
            const over = used > limit;
            return (
              <View key={type} style={{ gap: 8 }}>
                <View style={[styles.inline, { justifyContent: 'space-between' }]}>
                  <Txt size="strong">{name}</Txt>
                  <Txt size="small" color={over ? theme.red : theme.muted}>{over ? `${money(used - limit)} over` : `${money(limit - used)} left`}</Txt>
                </View>
                <Progress value={limit ? used / limit * 100 : used ? 100 : 0} color={over ? theme.red : theme.accent} />
              </View>
            );
          })}
        </Card>
      </Section>
      <Section title="Recent" action={<Button kind="plain" onPress={() => go('activity')}>See all</Button>}>
        <TransactionList items={monthly.slice(0, 5)} open={open} emptyText="No transactions this month" />
      </Section>
    </>
  );
}
