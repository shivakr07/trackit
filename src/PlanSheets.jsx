import React, { useState } from 'react';
import { View } from 'react-native';
import { money } from './domain.js';
import { dailyAllowance, messageFor, planAmounts, savePlan, spendingLevel } from './plan.js';
import { useTheme } from './theme.js';
import { Button, Field, IconButton, Row, Sheet, Txt, styles } from './ui.jsx';

const number = value => Number(String(value).replaceAll(',', '')) || 0;

export function PlanSheet({ data, commit, onClose }) {
  const theme = useTheme();
  const { settings } = data;
  const plan = planAmounts(data);
  const [form, setForm] = useState(() => ({
    displayName: settings.displayName, salary: settings.monthlyIncome ? String(settings.monthlyIncome) : '', bills: plan.salary ? String(plan.essentials) : '',
    savings: settings.savings?.length ? settings.savings.map(item => ({ ...item, amount: String(item.amount) })) : [{ name: '', amount: plan.savings ? String(plan.savings) : '' }],
  }));
  const [error, setError] = useState('');
  const set = key => value => { setError(''); setForm(previous => ({ ...previous, [key]: value })); };
  const setSaving = (index, key) => value => set('savings')(form.savings.map((item, position) => position === index ? { ...item, [key]: value } : item));
  const free = number(form.salary) - number(form.bills) - plan.goals - form.savings.reduce((total, item) => total + number(item.amount), 0);
  const save = () => { try { commit(current => savePlan(current, form)); onClose(); } catch (failure) { setError(failure.message); } };
  return (
    <Sheet visible title="Your monthly plan" onClose={onClose} footer={<Button onPress={save}>Save plan</Button>}>
      <Field label="Your name" value={form.displayName} onChangeText={set('displayName')} />
      <Field label="Monthly salary" numeric value={form.salary} onChangeText={set('salary')} placeholder="₹0" />
      <Field label="Bills and essentials each month" numeric value={form.bills} onChangeText={set('bills')} placeholder="₹0" hint="Rent, groceries, phone, health" />
      <Txt size="heading" style={{ marginBottom: 12 }}>What are you saving for?</Txt>
      {form.savings.map((item, index) => (
        <View key={item.id || index} style={[styles.inline, { alignItems: 'flex-end' }]}>
          <View style={styles.grow}><Field label="Saving for" value={item.name} onChangeText={setSaving(index, 'name')} placeholder="Anything you like" /></View>
          <View style={{ width: 110 }}><Field label="Each month" numeric value={item.amount} onChangeText={setSaving(index, 'amount')} placeholder="₹0" /></View>
          {form.savings.length > 1 && <View style={{ marginBottom: 18 }}><IconButton icon="trash-outline" label={`Remove ${item.name || 'saving'}`} onPress={() => set('savings')(form.savings.filter((_, position) => position !== index))} /></View>}
        </View>
      ))}
      <Button kind="secondary" icon="add" onPress={() => set('savings')([...form.savings, { name: '', amount: '' }])}>Add another saving</Button>
      <View style={{ marginTop: 18 }}>
        {plan.goals > 0 && <Row title="Monthly savings from Goals" trailing={money(plan.goals)} />}
        <Row last title="Free to spend this month" trailing={<Txt size="strong" color={free < 0 ? theme.red : theme.green}>{money(free)}</Txt>} />
      </View>
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginBottom: 8 }}>{error}</Txt>}
    </Sheet>
  );
}

export function DailySheet({ data, details = false, onClose }) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(details);
  const now = new Date();
  const daily = dailyAllowance(data, now);
  if (!daily) return null;
  const good = daily.left > 0;
  return (
    <Sheet visible title={good ? 'Free to spend today' : 'Take it easy today'} onClose={onClose} footer={<Button onPress={onClose}>{good ? 'Great' : 'Got it'}</Button>}>
      <Txt size="display" color={good ? theme.green : theme.ink} adjustsFontSizeToFit numberOfLines={1}>{money(daily.left)}</Txt>
      <Txt style={{ marginBottom: 14 }}>{messageFor(spendingLevel(daily, now), now)}</Txt>
      {!expanded && <Button kind="plain" onPress={() => setExpanded(true)}>See details</Button>}
      {expanded && (
        <>
          {daily.short > 0 && <Row title="Over this month's plan" trailing={<Txt size="strong" color={theme.red}>{money(daily.short)}</Txt>} />}
          <Row title="Salary" trailing={money(daily.salary)} />
          <Row title="Savings" trailing={`-${money(daily.saving)}`} />
          <Row title="Bills" trailing={`-${money(daily.bills)}`} />
          <Row title="Spent before today" trailing={`-${money(daily.spentBefore)}`} />
          <Row title={daily.daysLeft === 1 ? '1 day left' : `${daily.daysLeft} days left`} trailing={`${money(daily.allowance)} a day`} last={!daily.spentToday && !data.queue.length} />
          {daily.spentToday > 0 && <Row last={!data.queue.length} title="Spent today" trailing={`-${money(daily.spentToday)}`} />}
          {data.queue.length > 0 && <Row last title="Unsorted payments" trailing="Not counted" />}
        </>
      )}
    </Sheet>
  );
}
