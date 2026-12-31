import React, { useState } from 'react';
import { View } from 'react-native';
import { money } from './domain.js';
import { dailyAllowance, fromMonthly, messageFor, planAmounts, savePlan, spendingLevel, toMonthly } from './plan.js';
import { useTheme } from './theme.js';
import { Button, Field, IconButton, Row, Segmented, Sheet, Txt, styles } from './ui.jsx';

const number = value => Number(String(value).replaceAll(',', '')) || 0;

function convert(form, period) {
  if (form.period === period) return form;
  const change = value => number(value) ? String(fromMonthly(toMonthly(number(value), form.period), period)) : value;
  return { ...form, period, salary: change(form.salary), bills: change(form.bills), savings: form.savings.map(item => ({ ...item, amount: change(item.amount) })) };
}

export function PlanSheet({ data, commit, open, onClose }) {
  const theme = useTheme();
  const { settings } = data;
  const plan = planAmounts(data);
  const saved = settings.planPeriod || 'month';
  const show = value => String(fromMonthly(value, saved));
  // The figures as last typed, so switching periods back and forth never rounds them away.
  const [typed, setTyped] = useState(() => ({
    period: saved, displayName: settings.displayName, salary: settings.monthlyIncome ? show(settings.monthlyIncome) : '', bills: plan.salary ? show(plan.bills) : '',
    savings: settings.savings?.length ? settings.savings.map(item => ({ ...item, amount: show(item.amount) })) : [{ name: '', amount: plan.savings ? show(plan.savings) : '' }],
  }));
  const [period, setPeriod] = useState(saved);
  const form = convert(typed, period);
  const goals = fromMonthly(plan.goals, period);
  const emis = fromMonthly(plan.emis, period);
  const [error, setError] = useState('');
  const set = key => value => { setError(''); setTyped({ ...form, [key]: value }); };
  const setSaving = (index, key) => value => set('savings')(form.savings.map((item, position) => position === index ? { ...item, [key]: value } : item));
  const saving = goals + form.savings.reduce((total, item) => total + number(item.amount), 0);
  const free = number(form.salary) - number(form.bills) - emis - saving;
  const first = !settings.onboardingDone;
  const untouched = number(form.salary) > 0 && !number(form.bills) && form.savings.length === 1 && !number(form.savings[0].amount);
  const suggest = () => setTyped({ ...form, bills: String(Math.max(0, Math.round(number(form.salary) * 0.5 - emis))), savings: [{ ...form.savings[0], amount: String(Math.round(number(form.salary) * 0.2)) }] });
  const save = () => {
    try {
      commit(current => { const next = savePlan(current, form); return first ? { ...next, settings: { ...next.settings, exploreSeen: true } } : next; });
      if (first) open('explore'); else onClose();
    } catch (failure) { setError(failure.message); }
  };
  return (
    <Sheet visible title="Your plan" onClose={onClose} footer={<Button onPress={save}>Save plan</Button>}>
      <View style={{ marginBottom: 16 }}><Segmented label="Plan by" options={[['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']]} value={period} onChange={value => { setError(''); setPeriod(value); }} /></View>
      <Field label="Your name" value={form.displayName} onChangeText={set('displayName')} />
      <Field label={`Salary or income each ${period}`} numeric value={form.salary} onChangeText={set('salary')} placeholder="₹0" />
      {untouched && <Button kind="secondary" style={{ marginBottom: 6 }} onPress={suggest}>Not sure? Try 50-30-20</Button>}
      {untouched && <Txt size="small" color={theme.muted} style={{ marginBottom: 16 }}>A common starting point: 50% needs, 30% wants, 20% savings.</Txt>}
      <Field label={`Bills and essentials each ${period}`} numeric value={form.bills} onChangeText={set('bills')} placeholder="₹0" hint="Rent, groceries, phone, health. Add EMIs separately." />
      <Txt size="heading">How much do you want to save?</Txt>
      <Txt size="small" color={theme.muted} style={{ marginTop: 2, marginBottom: 12 }}>Trackit keeps this aside, so it isn't part of your spending money.</Txt>
      {form.savings.map((item, index) => (
        <View key={item.id || index} style={[styles.inline, { alignItems: 'flex-end' }]}>
          <View style={styles.grow}><Field label={`Save each ${period}`} numeric value={item.amount} onChangeText={setSaving(index, 'amount')} placeholder="₹0" /></View>
          <View style={styles.grow}><Field label="What for? (optional)" value={item.name} onChangeText={setSaving(index, 'name')} placeholder="Trip, phone" /></View>
          {form.savings.length > 1 && <View style={{ marginBottom: 18 }}><IconButton icon="trash-outline" label={`Remove ${item.name || 'saving'}`} onPress={() => set('savings')(form.savings.filter((_, position) => position !== index))} /></View>}
        </View>
      ))}
      <Button kind="secondary" icon="add" onPress={() => set('savings')([...form.savings, { name: '', amount: '' }])}>Save for something else too</Button>
      <View style={{ marginTop: 18 }}>
        {emis > 0 && <Row title="Your EMIs" trailing={money(emis)} />}
        {plan.goals > 0 && <Row title="For your goals" trailing={money(goals)} />}
        <Row title={`You save each ${period}`} trailing={money(saving)} />
        <Row last title={`You can spend each ${period}`} trailing={<Txt size="strong" color={free < 0 ? theme.red : theme.green}>{money(free)}</Txt>} />
      </View>
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginBottom: 8 }}>{error}</Txt>}
      <Txt size="small" color={theme.muted} style={{ marginTop: 8 }}>Loan and prize alerts aren't tracked, as many are spam. Add real ones yourself with +.</Txt>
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
          <Row title="Salary this month" trailing={money(daily.salary)} />
          <Row title="Kept aside to save" trailing={`-${money(daily.saving)}`} />
          <Row title="Bills" trailing={`-${money(daily.bills - daily.emis)}`} />
          {daily.emis > 0 && <Row title="EMIs" trailing={`-${money(daily.emis)}`} />}
          {daily.beforeStart > 0 && <Row title="Days before you started" trailing={`-${money(daily.beforeStart)}`} />}
          <Row title="Spent before today" trailing={`-${money(daily.spentBefore)}`} />
          <Row title={daily.daysLeft === 1 ? '1 day left' : `${daily.daysLeft} days left`} trailing={`${money(daily.allowance)} a day`} last={!daily.spentToday && !data.queue.length} />
          {daily.spentToday > 0 && <Row last={!data.queue.length} title="Spent today" trailing={`-${money(daily.spentToday)}`} />}
          {data.queue.length > 0 && <Row last title="Unsorted payments" trailing="Included" />}
        </>
      )}
    </Sheet>
  );
}
