import React from 'react';
import { View } from 'react-native';
import { categories, money } from '../domain.js';
import { useTheme } from '../theme.js';
import { Card, CategoryIcon, Empty, Progress, Section, Txt, styles } from '../ui.jsx';
import { MonthPicker } from './shared.jsx';
import { AiInsights } from '../Ai.jsx';

export default function Insights({ app }) {
  const theme = useTheme();
  const { summary, date, setDate } = app;
  const rate = summary.income ? Math.round(summary.saved / summary.income * 100) : null;
  return (
    <>
      <MonthPicker date={date} setDate={setDate} />
      <Card style={styles.inline}>
        <View style={styles.grow}>
          <Txt size="small" color={theme.muted}>Spent</Txt>
          <Txt size="heading">{money(summary.spending)}</Txt>
        </View>
        <View style={styles.grow}>
          <Txt size="small" color={theme.muted}>Savings rate</Txt>
          <Txt size="heading">{rate === null ? 'No income yet' : `${rate}%`}</Txt>
        </View>
      </Card>
      <Section title="Where it went">
        <Card style={{ gap: 20 }}>
          {summary.byCategory.length ? summary.byCategory.map(item => {
            const category = categories.find(candidate => candidate.name === item.name) || categories[categories.length - 1];
            return (
              <View key={item.name} style={styles.inline}>
                <CategoryIcon icon={category.icon} color={category.color} size={40} />
                <View style={[styles.grow, { gap: 8 }]}>
                  <View style={[styles.inline, { justifyContent: 'space-between' }]}>
                    <Txt size="strong">{item.name}</Txt>
                    <Txt size="strong">{money(item.amount)}</Txt>
                  </View>
                  <Progress value={item.amount / summary.spending * 100} color={category.color} />
                </View>
              </View>
            );
          }) : <Empty icon="bar-chart-outline" text="No spending recorded this month" />}
        </Card>
      </Section>
      <AiInsights app={app} />
    </>
  );
}
