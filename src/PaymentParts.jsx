import React, { useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { returnOptions } from './counting.js';
import { money } from './domain.js';
import { useTheme } from './theme.js';
import { dayInput } from './tracking.js';
import { Chip, Field, Row, Txt, styles } from './ui.jsx';

export function DayField({ value, onChange }) {
  const theme = useTheme();
  const now = new Date();
  const days = [['Today', dayInput(now)], ['Yesterday', dayInput(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))]];
  const [typing, setTyping] = useState(!days.some(([, day]) => day === value));
  return (
    <View style={{ marginBottom: 16 }}>
      <Txt size="small" color={theme.muted} style={{ marginBottom: 8 }}>Date</Txt>
      <View style={styles.wrap}>
        {days.map(([title, day]) => <Chip key={title} selected={!typing && value === day} onPress={() => { setTyping(false); onChange(day); }}>{title}</Chip>)}
        <Chip selected={typing} onPress={() => setTyping(true)}>Other date</Chip>
      </View>
      {typing && <View style={{ marginTop: 12, marginBottom: -16 }}><Field label="Day, month and year" value={value} onChangeText={onChange} placeholder="DD/MM/YYYY" /></View>}
    </View>
  );
}

export function ReturnPicker({ all, amount, date, value, onChange }) {
  const theme = useTheme();
  const options = amount > 0 ? returnOptions(all, { amount, date }) : [];
  const shown = options.filter(({ item }, index) => index < 4 || item.id === value);
  if (!shown.length) return null;
  const radio = selected => <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={21} color={theme.ink} />;
  return (
    <View style={{ marginTop: 16 }}>
      <Txt size="small" color={theme.muted}>Which payment was it for?</Txt>
      {shown.map(({ item, owed }) => (
        <Row
          key={item.id}
          title={item.merchant_name}
          detail={`${new Date(item.transaction_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}${owed ? ` · ${money(owed)} to come back` : ''}`}
          trailing={<View style={styles.inline}><Txt>{money(item.group_total ?? item.amount)}</Txt>{radio(value === item.id)}</View>}
          onPress={() => onChange(item.id)}
          label={`For ${item.merchant_name}`}
        />
      ))}
      <Row last title="None of these" trailing={radio(!value)} onPress={() => onChange(null)} label="None of these" />
    </View>
  );
}
