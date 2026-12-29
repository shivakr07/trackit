import React from 'react';
import { View } from 'react-native';
import AiInsights from '../AskAi.jsx';
import { DayBars, ShareBar, shade } from '../charts.jsx';
import { bucketNames, dailySpending, money } from '../domain.js';
import { bucketOf } from '../plan.js';
import { useTheme } from '../theme.js';
import { Empty, IconButton, Progress, Row, Section, Txt, styles } from '../ui.jsx';
import { MonthPicker } from './shared.jsx';

function MonthlyPlan({ app }) {
  const theme = useTheme();
  const { allocation, spent, open } = app;
  const setAside = allocation('savings') + allocation('goals');
  return (
    <Section title="Monthly plan" action={<View style={{ marginRight: -13 }}><IconButton icon="options-outline" label="Edit plan" onPress={() => open('profile')} /></View>}>
      <View style={{ gap: 18 }}>
        {['essentials', 'fun'].map(type => {
          const limit = allocation(type);
          const used = spent(type);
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
        {setAside > 0 && <View style={[styles.inline, { justifyContent: 'space-between' }]}><Txt size="strong">Savings</Txt><Txt size="small" color={theme.muted}>{money(setAside)}</Txt></View>}
      </View>
    </Section>
  );
}

export default function Insights({ app }) {
  const theme = useTheme();
  const { data, summary, date, setDate } = app;
  const now = new Date();
  const thisMonth = date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  // Rent and bills would flatten every other bar.
  const days = dailySpending(data.transactions.filter(item => bucketOf(item) === 'fun'), date);
  const highest = Math.max(...days);
  const slices = summary.byCategory.map(item => ({ ...item, key: item.name, share: item.amount / summary.spending }));
  const percent = share => share < 0.01 ? 'Under 1%' : `${Math.round(share * 100)}%`;
  return (
    <>
      <MonthPicker date={date} setDate={setDate} />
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
              leading={<View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: theme.accent, opacity: shade(index) }} />}
              title={slice.name}
              trailing={<View style={styles.inline}><Txt size="small" color={theme.muted}>{percent(slice.share)}</Txt><Txt size="strong">{money(slice.amount)}</Txt></View>}
            />
          ))}
        </>
      ) : <Empty icon="pie-chart-outline" text="No spending this month" />}
      {highest > 0 && (
        <Section title="Everyday spending" action={<Txt size="small" color={theme.muted}>Without bills</Txt>}>
          <DayBars days={days} today={thisMonth ? now.getDate() : 0} label={`Daily spending without bills. Highest was ${money(highest)} on day ${days.indexOf(highest) + 1}.`} />
        </Section>
      )}
      <MonthlyPlan app={app} />
      <AiInsights app={app} />
    </>
  );
}
