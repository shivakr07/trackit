import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { finishWant, setSetting, setTheme } from '../actions.js';
import { exportBackup, pickBackup } from '../backup.js';
import { TopicList } from '../Explore.jsx';
import { cooldown, money } from '../domain.js';
import { themeOptions, useTheme } from '../theme.js';
import { dayText } from '../tracking.js';
import { Button, Card, Empty, Row, Section, Segmented, Txt, styles } from '../ui.jsx';

function MenuIcon({ name }) {
  const theme = useTheme();
  return <Ionicons name={name} size={21} color={theme.ink} />;
}

function Chevron() {
  const theme = useTheme();
  return <Ionicons name="chevron-forward" size={20} color={theme.faint} />;
}

export const Explore = ({ app }) => <TopicList go={app.go} open={app.open} />;

export function More({ app }) {
  const theme = useTheme();
  const { data, go, open } = app;
  const pages = [['explore', 'Explore', 'Real money problems, solved', 'compass-outline'], ['emis', 'EMIs', 'Yours, and a check before you buy', 'card-outline'], ['family', 'For my family', 'Your accounts and policies, private', 'people-circle-outline'], ['group', 'Group spend', 'Full bills and your share', 'people-outline'], ['wants', 'Want list', 'Wait 48 hours before buying', 'cart-outline'], ['subscriptions', 'Subscriptions', 'Payments that repeat', 'repeat-outline'], ['categories', 'Categories', 'Add your own', 'pricetags-outline'], ['settings', 'Settings', 'Theme, start date and backup', 'settings-outline'], ['about', 'About', 'Privacy and your data', 'shield-checkmark-outline']];
  return (
    <>
      <View>
        <Row leading={<MenuIcon name="person-circle-outline" />} title={data.settings.displayName || 'Your profile'} detail={data.settings.monthlyIncome ? `${money(data.settings.monthlyIncome)} a month` : 'Add your salary'} trailing={<Chevron />} onPress={() => open('profile')} label="Edit profile" />
        {pages.map(([key, title, detail, icon], index) => <Row key={key} last={index === pages.length - 1} leading={<MenuIcon name={icon} />} title={title} detail={detail} trailing={<Chevron />} onPress={() => go(key)} label={title} />)}
      </View>
      <Txt size="small" color={theme.muted} accessibilityLabel="Made with love" style={{ textAlign: 'center', marginTop: 32 }}>Made with love ❤️</Txt>
    </>
  );
}

export function Settings({ app }) {
  const theme = useTheme();
  const { data, all, run, open, notify } = app;
  const [busy, setBusy] = useState(false);
  const attempt = async operation => {
    setBusy(true);
    try { await operation(); } catch (failure) { notify(failure.message); } finally { setBusy(false); }
  };
  return (
    <>
      <Section title="Theme">
        <Card style={{ gap: 12 }}>
          <Segmented label="Theme" options={themeOptions} value={data.settings.theme || 'system'} onChange={value => run(current => setTheme(current, value))} />
          <Txt size="small" color={theme.muted}>Device follows your phone's light or dark setting.</Txt>
        </Card>
      </Section>
      <Section title="Tracking">
        <Row title="Start date" detail={data.settings.startDate ? `From ${dayText(data.settings.startDate)}` : 'Every payment'} trailing={<Chevron />} onPress={() => open('start')} label="Start date" />
        <Row last title="Reset" detail="Delete payments or everything" trailing={<Chevron />} onPress={() => open('reset')} label="Reset" />
      </Section>
      <Section title="Friend reminders">
        <Card style={{ gap: 12 }}>
          <Segmented label="Friend reminders" options={[['off', 'Off'], ['on', 'On']]} value={data.settings.friendReminders || 'off'} onChange={value => run(current => setSetting(current, 'friendReminders', value))} />
          <Txt size="small" color={theme.muted}>Remembers who owes you and writes a gentle message. You always press send.</Txt>
        </Card>
      </Section>
      <Section title="Backup">
        <Card style={{ gap: 12 }}>
          <Txt size="small" color={theme.muted}>Backup files are not encrypted and include your family list. Keep them private.</Txt>
          <Button disabled={busy} icon="download-outline" onPress={() => attempt(async () => { await exportBackup(all); notify('Backup exported.'); })}>Export backup</Button>
          <Button disabled={busy} kind="secondary" icon="folder-open-outline" onPress={() => attempt(async () => { const backup = await pickBackup(); if (backup) open('restore', { backup }); })}>Restore backup</Button>
        </Card>
      </Section>
    </>
  );
}

export function Wants({ app }) {
  const theme = useTheme();
  const { data, open, run } = app;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const skipped = data.wants.filter(want => want.status === 'skipped').reduce((total, want) => total + want.amount, 0);
  const statusOf = want => {
    if (want.status !== 'waiting') return want.status === 'bought' ? 'Bought' : 'Skipped';
    const minutes = Math.ceil(Math.max(0, want.created_at + cooldown - now) / 60000);
    return minutes ? `${Math.floor(minutes / 60)}h ${minutes % 60}m left` : 'Ready to decide';
  };
  return (
    <View style={{ gap: 14 }}>
      {skipped > 0 && <Card><Txt color={theme.muted}>Saved by skipping</Txt><Txt size="title" color={theme.green}>{money(skipped)}</Txt></Card>}
      {data.wants.length ? [...data.wants].reverse().map(want => (
        <Card key={want.id} style={{ gap: 8 }}>
          <View style={[styles.inline, { justifyContent: 'space-between' }]}><Txt size="heading">{want.name}</Txt><Txt size="strong">{money(want.amount)}</Txt></View>
          {want.reason !== '' && <Txt color={theme.muted}>{want.reason}</Txt>}
          <Txt size="strong" color={theme.accent}>{statusOf(want)}</Txt>
          {want.status === 'waiting' && (
            <View style={[styles.wrap, { marginTop: 6 }]}>
              <Button kind="secondary" onPress={() => run(current => finishWant(current, want.id, 'skipped'))}>Skip it</Button>
              <Button disabled={now < want.created_at + cooldown} onPress={() => run(current => finishWant(current, want.id, 'bought'))}>I bought it</Button>
            </View>
          )}
        </Card>
      )) : <Card><Empty icon="cart-outline" text="Your want list is empty" /></Card>}
      <Button kind={data.wants.length ? 'secondary' : 'primary'} icon="add" onPress={() => open('want')}>Add an item</Button>
    </View>
  );
}

function recurringPayments(transactions) {
  const groups = new Map();
  for (const item of transactions) {
    if (item.type !== 'debit') continue;
    const key = item.merchant_name.toLowerCase();
    groups.set(key, [...(groups.get(key) || []), item]);
  }
  return [...groups.values()].filter(items => {
    if (items.length < 2) return false;
    const dates = items.map(item => item.transaction_date).sort((first, second) => first - second);
    const gap = (dates[dates.length - 1] - dates[0]) / 86400000 / (dates.length - 1);
    return gap >= 5 && gap <= 370 && items.every(item => Math.abs(item.amount - items[0].amount) <= items[0].amount * 0.1);
  });
}

export function Subscriptions({ app }) {
  const recurring = recurringPayments(app.data.transactions);
  if (!recurring.length) return <Card><Empty icon="repeat-outline" text="No repeating payments found yet" /></Card>;
  return (
    <View>
      {recurring.map((items, index) => <Row key={items[0].id} last={index === recurring.length - 1} leading={<MenuIcon name="repeat-outline" />} title={items[0].merchant_name} detail={`${items.length} similar payments`} trailing={money(items[0].amount)} />)}
    </View>
  );
}
