import React from 'react';
import { View } from 'react-native';
import { categories, money } from '../domain.js';
import { useTheme } from '../theme.js';
import { Card, CategoryIcon, Empty, IconButton, Row, Txt, styles } from '../ui.jsx';

const fallback = categories[categories.length - 1];
export const categoryOf = item => categories.find(category => category.id === item.category_id) || fallback;

export function MonthPicker({ date, setDate }) {
  const move = amount => setDate(new Date(date.getFullYear(), date.getMonth() + amount, 1));
  return (
    <View style={[styles.inline, { justifyContent: 'space-between', marginBottom: 6 }]}>
      <IconButton icon="chevron-back" label="Previous month" onPress={() => move(-1)} />
      <Txt size="strong">{date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Txt>
      <IconButton icon="chevron-forward" label="Next month" onPress={() => move(1)} />
    </View>
  );
}

export function TransactionList({ items, open, emptyText }) {
  const theme = useTheme();
  if (!items.length) return <Card><Empty text={emptyText} /></Card>;
  return (
    <Card style={{ paddingVertical: 6 }}>
      {items.map((item, index) => {
        const category = categoryOf(item);
        const day = new Date(item.transaction_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        return (
          <Row
            key={item.id}
            last={index === items.length - 1}
            label={`Edit ${item.merchant_name} transaction`}
            leading={<CategoryIcon icon={category.icon} color={category.color} />}
            title={item.merchant_name}
            detail={`${item.category_name || 'Other'} · ${day}`}
            trailing={<Txt size="strong" color={item.type === 'credit' ? theme.green : theme.ink}>{item.type === 'credit' ? '+' : '-'}{money(item.amount)}</Txt>}
            onPress={() => open('detail', { item })}
          />
        );
      })}
    </Card>
  );
}
