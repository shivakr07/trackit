import React from 'react';
import { View } from 'react-native';
import { setSetting } from '../actions.js';
import { money } from '../domain.js';
import { useTheme } from '../theme.js';
import { Button, Card, CategoryIcon, Empty, IconButton, Row, Txt, styles } from '../ui.jsx';

export const iconOf = item => item.category_icon || 'ellipsis-horizontal-outline';

export function CaptureCard({ app }) {
  const theme = useTheme();
  const { capture, data, go, open, run } = app;
  if (!capture.supported) return null;
  if (capture.error) return <Card style={{ marginBottom: 14 }}><Txt accessibilityRole="alert" color={theme.red}>{capture.error}</Txt></Card>;
  if (capture.enabled && data.settings.smallPaymentsNoted) return null;
  if (capture.enabled) {
    return (
      <Card style={{ gap: 12, marginBottom: 14 }}>
        <Txt size="heading">Keep payment app notifications on</Txt>
        <Txt color={theme.muted}>Many banks are stopping SMS for payments of ₹500 or less. Trackit needs notifications from your payment apps to catch them.</Txt>
        <Button kind="secondary" onPress={() => run(current => setSetting(current, 'smallPaymentsNoted', true))}>Got it</Button>
      </Card>
    );
  }
  return (
    <Card style={{ gap: 12, marginBottom: 14 }}>
      <Txt size="heading">Track payments automatically</Txt>
      <Txt color={theme.muted}>Only payment alerts are saved, on this phone.</Txt>
      <Button onPress={() => open('consent')}>Set up</Button>
      <Button kind="plain" onPress={() => go('about')}>Need help?</Button>
    </Card>
  );
}

export function MonthPicker({ date, setDate }) {
  const move = amount => setDate(new Date(date.getFullYear(), date.getMonth() + amount, 1));
  return (
    <View style={[styles.inline, { justifyContent: 'space-between', marginHorizontal: -13, marginBottom: 6 }]}>
      <IconButton icon="chevron-back" label="Previous month" onPress={() => move(-1)} />
      <Txt size="strong">{date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Txt>
      <IconButton icon="chevron-forward" label="Next month" onPress={() => move(1)} />
    </View>
  );
}

export function TransactionList({ items, open, emptyText, showDay = true }) {
  const theme = useTheme();
  if (!items.length) return <Empty text={emptyText} />;
  return (
    <View>
      {items.map((item, index) => {
        const day = new Date(item.transaction_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        return (
          <Row
            key={item.id}
            last={index === items.length - 1}
            label={`Edit ${item.merchant_name} transaction`}
            leading={<CategoryIcon icon={iconOf(item)} />}
            title={item.merchant_name}
            detail={`${item.category_name || 'Other'}${item.group_total ? ' · Group' : ''}${item.returned ? ` · ${money(item.returned)} back` : ''}${showDay ? ` · ${day}` : ''}`}
            trailing={<Txt size="strong" color={item.type === 'credit' ? theme.green : theme.ink}>{item.type === 'credit' ? '+' : '-'}{money(item.amount)}</Txt>}
            onPress={() => open('detail', { item })}
          />
        );
      })}
    </View>
  );
}
