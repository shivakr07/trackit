import React, { useState } from 'react';
import { View } from 'react-native';
import AiInsights from '../AskAi.jsx';
import { Bars, ShareBar, rankStyle } from '../charts.jsx';
import { counted } from '../counting.js';
import { bucketNames, money } from '../domain.js';
import { barsOf, periodForPlan, periods, plannedFor, rangeOf, rangeSummary, rangeTitle, spentFor } from '../periods.js';
import { bucketOf } from '../plan.js';
import { useTheme } from '../theme.js';
import { Empty, IconButton, Progress, Row, Section, Segmented, Txt, styles } from '../ui.jsx';

function Plan({ app, title, range }) {
  const theme = useTheme();
  const { data, open } = app;
  const setAside = plannedFor(data, 'savings', range) + plannedFor(data, 'goals', range);
  return (
    <Section title={title} action={<View style={{ marginRight: -13 }}><IconButton icon="options-outline" label="Edit plan" onPress={() => open('profile')} /></View>}>
      <View style={{ gap: 18 }}>
        {['essentials', 'fun'].map(type => {
          const limit = plannedFor(data, type, range);
          const used = spentFor(data, type, range);
          const over = used > limit;
          return (
            <View key={type} style={{ gap: 8 }}>
              <View style={[styles.inline, { justifyContent: 'space-between' }]}>
                <Txt size="strong">{bucketNames[type]}</Txt>
                <Txt size="small" color={over ? theme.red : theme.muted}>{over ? `${money(used - limit)} over` : `${money(limit - used)} left`}</Txt>
              </View>
              <Progress value={limit ? used / limit * 100 : used ? 100 : 0} color={over ? theme.red : theme.accent} />
            </View>
          );
        })}
        {setAside > 0 && <View style={[styles.inline, { justifyContent: 'space-between' }]}><Txt size="strong">Kept aside to save</Txt><Txt size="small" color={theme.muted}>{money(setAside)}</Txt></View>}
      </View>
    </Section>
  );
}

export default function Insights({ app: shell }) {
  const theme = useTheme();
  const app = { ...shell, data: counted(shell.data) };
  const { data } = app;
  const [period, setPeriod] = useState(periodForPlan[data.settings.planPeriod || 'month']);
  const [offset, setOffset] = useState(0);
  const now = new Date();
  const range = rangeOf(period, offset, now);
  const summary = rangeSummary(data.transactions, range);
  // Rent and bills would flatten every other bar.
  const bars = barsOf(data.transactions.filter(item => bucketOf(item) === 'fun'), range);
  const highest = Math.max(...bars.map(bar => bar.amount));
  const slices = summary.byCategory.map(item => ({ ...item, key: item.name, share: item.amount / summary.spending }));
  const percent = share => share < 0.01 ? 'Under 1%' : `${Math.round(share * 100)}%`;
  return (
    <>
      <Segmented label="Period" options={Object.entries(periods).map(([key, { name }]) => [key, key, name])} value={period} onChange={value => { setPeriod(value); setOffset(0); }} />
      <View style={[styles.inline, { justifyContent: 'space-between', marginHorizontal: -13, marginVertical: 6 }]}>
        <IconButton icon="chevron-back" label="Earlier" onPress={() => setOffset(offset - 1)} />
        <Txt size="strong">{rangeTitle(range)}</Txt>
        <IconButton icon="chevron-forward" label="Later" onPress={() => setOffset(offset + 1)} />
      </View>
      {slices.length ? (
        <>
          <Txt size="small" color={theme.muted} style={{ marginTop: 8 }}>Spent</Txt>
          <Txt size="display" adjustsFontSizeToFit numberOfLines={1}>{money(summary.spending)}</Txt>
          {summary.income > 0 && <Txt size="small" color={summary.saved < 0 ? theme.red : theme.muted}>{summary.saved < 0 ? 'More than your income' : `${Math.round(summary.saved / summary.income * 100)}% of income saved`}</Txt>}
          <View style={{ marginTop: 20, marginBottom: 8 }}>
            <ShareBar shares={slices} label={`Spending by category: ${slices.map(slice => `${slice.name} ${percent(slice.share)}`).join(', ')}`} />
          </View>
          {slices.map((slice, index) => (
            <Row
              key={slice.key}
              last={index === slices.length - 1}
              leading={<View style={[{ width: 10, height: 10, borderRadius: 2 }, rankStyle(theme, index)]} />}
              title={slice.name}
              trailing={<View style={styles.inline}><Txt size="small" color={theme.muted}>{percent(slice.share)}</Txt><Txt size="strong">{money(slice.amount)}</Txt></View>}
            />
          ))}
        </>
      ) : <Empty icon="pie-chart-outline" text="No spending in this period" />}
      {highest > 0 && (
        <Section title="Everyday spending" action={<Txt size="small" color={theme.muted}>Without bills, top 3 in red</Txt>}>
          <Bars bars={bars} now={now} label={`Spending without bills. The highest bar is ${money(highest)}.`} />
        </Section>
      )}
      <Plan app={app} title={periods[period].plan} range={range} />
      <AiInsights app={app} range={range} />
    </>
  );
}
