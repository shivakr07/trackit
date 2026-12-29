import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, Section, Segmented } from '../ui.jsx';
import { MonthPicker, TransactionList } from './shared.jsx';

export default function Activity({ app }) {
  const { monthly, date, setDate, open } = app;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const query = search.trim().toLowerCase();
  const visible = monthly.filter(item => (filter === 'all' || item.type === filter) && `${item.merchant_name} ${item.category_name} ${item.amount}`.toLowerCase().includes(query));
  return (
    <>
      <MonthPicker date={date} setDate={setDate} />
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Merchant, category or amount" />
      <Segmented label="Transaction type" options={[['all', 'All'], ['debit', 'Expenses'], ['credit', 'Income']]} value={filter} onChange={setFilter} />
      <Section title={visible.length === 1 ? '1 transaction' : `${visible.length} transactions`}>
        <TransactionList items={visible} open={open} emptyText="No matching transactions" />
      </Section>
      <View style={{ marginTop: 16 }}>
        <Button kind="secondary" icon="mail-outline" onPress={() => open('sms')}>Paste a bank message</Button>
      </View>
    </>
  );
}
