import React, { useState } from 'react';
import { View } from 'react-native';
import { groupByDay, money } from '../domain.js';
import { useTheme } from '../theme.js';
import { Button, Card, Empty, Field, Section, Segmented, Txt } from '../ui.jsx';
import { MonthPicker, TransactionList } from './shared.jsx';

function dayName(day) {
  const now = new Date();
  if (day === new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) return 'Today';
  if (day === new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime()) return 'Yesterday';
  return new Date(day).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function Activity({ app }) {
  const theme = useTheme();
  const { monthly, date, setDate, open } = app;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const query = search.trim().toLowerCase();
  const visible = monthly.filter(item => (filter === 'all' || item.type === filter) && `${item.merchant_name} ${item.category_name} ${item.amount}`.toLowerCase().includes(query));
  return (
    <>
      <MonthPicker date={date} setDate={setDate} />
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Shop, category or amount" />
      <Segmented label="Transaction type" options={[['all', 'All'], ['debit', 'Expenses'], ['credit', 'Income']]} value={filter} onChange={setFilter} />
      {visible.length ? groupByDay(visible).map(({ day, items, spent }) => (
        <Section key={day} title={dayName(day)} action={spent > 0 && <Txt size="small" color={theme.muted}>{money(spent)} spent</Txt>}>
          <TransactionList items={items} open={open} showDay={false} />
        </Section>
      )) : <Card style={{ marginTop: 16 }}><Empty text={monthly.length ? 'No matching transactions' : 'No transactions this month'} /></Card>}
      <View style={{ marginTop: 16 }}>
        <Button kind="secondary" icon="mail-outline" onPress={() => open('sms')}>Paste a bank message</Button>
      </View>
    </>
  );
}
