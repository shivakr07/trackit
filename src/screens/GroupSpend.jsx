import React from 'react';
import { View } from 'react-native';
import { money } from '../domain.js';
import { groupSummary } from '../group.js';
import { useTheme } from '../theme.js';
import { Card, CategoryIcon, Empty, Row, Section, Txt, styles } from '../ui.jsx';
import { MonthPicker, categoryOf } from './shared.jsx';

export default function GroupSpend({ app }) {
  const theme = useTheme();
  const { monthly, date, setDate, open } = app;
  const { items, paid, mine, others } = groupSummary(monthly);
  return (
    <>
      <MonthPicker date={date} setDate={setDate} />
      <Card>
        <Txt color={theme.muted}>You paid for groups</Txt>
        <Txt size="display" adjustsFontSizeToFit numberOfLines={1}>{money(paid)}</Txt>
        <View style={[styles.inline, { marginTop: 14 }]}>
          <View style={styles.grow}><Txt size="small" color={theme.muted}>Your share</Txt><Txt size="strong">{money(mine)}</Txt></View>
          <View style={styles.grow}><Txt size="small" color={theme.muted}>Paid for others</Txt><Txt size="strong">{money(others)}</Txt></View>
        </View>
      </Card>
      <Section title="Group expenses">
        <Card style={items.length ? { paddingVertical: 6 } : undefined}>
          {items.length ? items.map((item, index) => {
            const category = categoryOf(item);
            return <Row key={item.id} last={index === items.length - 1} leading={<CategoryIcon icon={category.icon} color={category.color} />} title={item.merchant_name} detail={`${category.name}${item.group_people ? ` · ${item.group_people} people` : ''} · your share ${money(item.amount)}`} trailing={money(item.group_total)} onPress={() => open('detail', { item })} label={`Edit ${item.merchant_name} transaction`} />;
          }) : <Empty icon="people-outline" text="No group expenses this month" />}
        </Card>
      </Section>
    </>
  );
}
