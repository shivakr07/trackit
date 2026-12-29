import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { bucketNames, categories, cooldown, createTransaction, generateId, money, monthSummary, parseSms, positiveAmount, validateBackup } from './src/domain.js';
import { loadData, saveData } from './src/storage';

const palette = { ink: '#1A1A2E', muted: '#6B7280', purple: '#7C5CFC', background: '#F8F7FF', line: '#E8E5F2', green: '#00856A', red: '#C43E4C' };
const tabs = [['home', 'Home', 'home-outline'], ['transactions', 'Txns', 'receipt-outline'], ['goals', 'Goals', 'flag-outline'], ['summary', 'Insights', 'bar-chart-outline'], ['wants', 'Want List', 'cart-outline'], ['settings', 'Settings', 'settings-outline']];
const titles = { home: 'Trackit', transactions: 'Transactions', goals: 'Goals', summary: 'Monthly Insights', wants: 'Impulse Firewall', settings: 'Settings', chat: 'Budget assistant', subscriptions: 'Subscriptions', investments: 'Future Me', achievements: 'Achievements' };

function IconButton({ icon, label, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} title={label} onPress={onPress} style={styles.iconButton}><Ionicons name={icon} size={22} color={palette.ink} /></Pressable>;
}
function Button({ children, onPress, secondary = false, disabled = false, icon }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondary, disabled && { opacity: 0.4 }]}>{icon && <Ionicons name={icon} size={18} color={secondary ? palette.purple : '#FFFFFF'} />}<Text style={[styles.buttonText, secondary && { color: palette.purple }]}>{children}</Text></Pressable>;
}
function Field({ label, value, onChangeText, numeric = false, multiline = false, placeholder }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={String(value ?? '')} onChangeText={onChangeText} keyboardType={numeric ? 'decimal-pad' : 'default'} multiline={multiline} placeholder={placeholder} placeholderTextColor="#9692A3" style={[styles.input, multiline && { minHeight: 110, textAlignVertical: 'top' }]} /></View>;
}
function Section({ title, action, children }) {
  return <View style={styles.section}><View style={styles.heading}><Text style={styles.sectionTitle}>{title}</Text>{action}</View>{children}</View>;
}
function Empty({ icon = 'receipt-outline', text }) {
  return <View style={styles.empty}><Ionicons name={icon} size={32} color="#AAA1C7" /><Text style={styles.muted}>{text}</Text></View>;
}
function Progress({ value, color = palette.purple }) {
  return <View style={styles.track}><View style={[styles.fill, { width: `${Math.max(0, Math.min(100, value || 0))}%`, backgroundColor: color }]} /></View>;
}
function Stat({ label, value, color = palette.ink }) {
  return <View style={styles.stat}><Text style={styles.muted}>{label}</Text><Text style={[styles.statValue, { color }]}>{money(value)}</Text></View>;
}

export default function App() {
  const [data, setData] = useState(null);
  const [fatal, setFatal] = useState('');
  const [screen, setScreen] = useState('home');
  const [date, setDate] = useState(new Date());
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [clock, setClock] = useState(Date.now());
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    try { setData(loadData()); } catch (failure) { setFatal(`Cannot read local data: ${failure.message}`); }
    const timer = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const open = (kind, values = {}) => { setError(''); setForm(values); setModal(kind); };
  const field = key => value => setForm(previous => ({ ...previous, [key]: value }));
  const commit = next => { saveData(next); setData(next); };
  const act = operation => { setError(''); try { operation(); } catch (failure) { setError(failure.message); } };
  if (!data) return <SafeAreaProvider><SafeAreaView style={styles.root}><View style={styles.empty}>{fatal ? <Text style={styles.error}>{fatal}</Text> : <ActivityIndicator size="large" color={palette.purple} />}</View></SafeAreaView></SafeAreaProvider>;

  const summary = monthSummary(data.transactions, date);
  const monthly = data.transactions.filter(item => {
    const timestamp = new Date(item.transaction_date);
    return timestamp.getMonth() === date.getMonth() && timestamp.getFullYear() === date.getFullYear();
  }).sort((first, second) => second.transaction_date - first.transaction_date);
  const visible = monthly.filter(item => (filter === 'all' || item.type === filter) && `${item.merchant_name} ${item.category_name} ${item.amount}`.toLowerCase().includes(search.toLowerCase()));
  const spent = type => monthly.filter(item => item.type === 'debit' && (item.bucket_id === type || (!item.bucket_id && (categories.find(category => category.id === item.category_id)?.essential ? 'essentials' : 'fun') === type))).reduce((total, item) => total + Math.round(item.amount * 100), 0) / 100;
  const allocation = type => data.buckets.find(bucket => bucket.type === type && bucket.month === date.getMonth() + 1 && bucket.year === date.getFullYear())?.allocated_amount ?? 0;
  const openSettings = () => open('settings', { ...data.settings, monthlyIncome: String(data.settings.monthlyIncome || ''), ...data.settings.allocations });
  const newTransaction = () => open('transaction', { type: 'debit', categoryId: 'cat-01', paymentMode: 'manual' });

  function saveForm() {
    act(() => {
      if (modal === 'transaction') {
        const transaction = createTransaction({ amount: form.amount, type: form.type, merchant: form.merchant, categoryId: form.categoryId, paymentMode: form.paymentMode || 'manual' });
        commit({ ...data, transactions: [transaction, ...data.transactions] });
      } else if (modal === 'goal') {
        if (!form.name?.trim()) throw new Error('Enter a goal name.');
        const goal = { id: generateId(), name: form.name.trim(), target_amount: positiveAmount(form.amount), saved_amount: 0, monthly_amount: form.monthly ? positiveAmount(form.monthly) : null, target_date: null, icon: 'flag-outline', status: 'active' };
        commit({ ...data, goals: [...data.goals, goal] });
      } else if (modal === 'deposit') {
        const goal = data.goals.find(item => item.id === form.id);
        if (!goal || goal.status !== 'active') throw new Error('This goal is not active.');
        const amount = positiveAmount(form.amount);
        const saved = (Math.round(goal.saved_amount * 100) + Math.round(amount * 100)) / 100;
        commit({ ...data, goals: data.goals.map(item => item.id === goal.id ? { ...item, saved_amount: saved, status: saved >= item.target_amount ? 'achieved' : item.status } : item), deposits: [...data.deposits, { id: generateId(), goal_id: goal.id, amount, source: 'manual', deposited_at: Date.now() }] });
      } else if (modal === 'want') {
        if (!form.name?.trim()) throw new Error('Enter an item name.');
        commit({ ...data, wants: [...data.wants, { id: generateId(), name: form.name.trim(), amount: positiveAmount(form.amount), reason: form.reason || '', created_at: Date.now(), status: 'waiting' }] });
      } else if (modal === 'sms') {
        const parsed = parseSms(form.text || '', Date.now());
        if (!parsed) throw new Error('No completed financial transaction found in this message.');
        if (data.transactions.some(item => item.sms_hash === parsed.sms_hash)) throw new Error('This message has already been imported.');
        commit({ ...data, transactions: [parsed, ...data.transactions] });
      } else if (modal === 'settings' || modal === 'onboarding') {
        const monthlyIncome = form.monthlyIncome ? positiveAmount(form.monthlyIncome) : 0;
        const allocations = Object.fromEntries(Object.keys(bucketNames).map(key => [key, Number(form[key])]));
        if (Object.values(allocations).some(value => !Number.isFinite(value) || value < 0 || value > 100) || Math.abs(Object.values(allocations).reduce((total, value) => total + value, 0) - 100) > 0.001) throw new Error('Bucket percentages must add up to 100%.');
        const now = new Date();
        const buckets = data.buckets.filter(bucket => bucket.month !== now.getMonth() + 1 || bucket.year !== now.getFullYear());
        for (const [type, percent] of Object.entries(allocations)) buckets.push({ id: generateId(), name: bucketNames[type], type, allocated_amount: Math.round(monthlyIncome * percent) / 100, spent_amount: 0, month: now.getMonth() + 1, year: now.getFullYear() });
        commit({ ...data, buckets, settings: { ...data.settings, displayName: form.displayName?.trim() || 'Friend', monthlyIncome, allocations, onboardingDone: true } });
      } else if (modal === 'backup') {
        commit(validateBackup(JSON.parse(form.text || '')));
        setNotice('Backup restored.');
      } else if (modal === 'detail') {
        const category = categories.find(item => item.id === form.categoryId);
        if (!category) throw new Error('Choose a category.');
        commit({ ...data, transactions: data.transactions.map(item => item.id === form.id ? { ...item, category_id: category.id, category_name: category.name, category_icon: category.icon, bucket_id: item.type === 'debit' ? (category.essential ? 'essentials' : 'fun') : null, synced: 0 } : item) });
      }
      setModal(null);
    });
  }
  async function exportBackup() {
    setBusy(true);
    try {
      const text = JSON.stringify(data, null, 2);
      const name = `trackit-backup-${new Date().toISOString().slice(0, 10)}.json`;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = name;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const uri = `${FileSystem.cacheDirectory}${name}`;
        await FileSystem.writeAsStringAsync(uri, text);
        if (!await Sharing.isAvailableAsync()) throw new Error('Sharing is unavailable on this device.');
        await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Trackit backup' });
      }
      setNotice('Backup exported.');
    } catch (failure) { setNotice(failure.message); } finally { setBusy(false); }
  }
  async function chooseBackup() {
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
      if (!result.canceled) {
        const asset = result.assets[0];
        const text = Platform.OS === 'web' ? await (await fetch(asset.uri)).text() : await FileSystem.readAsStringAsync(asset.uri);
        validateBackup(JSON.parse(text)); open('backup', { text });
      }
    } catch (failure) { setNotice(failure.message); } finally { setBusy(false); }
  }
  function finishWant(want, status) {
    act(() => {
      if (want.status !== 'waiting') return;
      if (status === 'bought' && Date.now() < want.created_at + cooldown) throw new Error('The 48-hour timer has not finished.');
      const transactions = status === 'bought' ? [createTransaction({ amount: want.amount, type: 'debit', merchant: want.name, categoryId: 'cat-04' }), ...data.transactions] : data.transactions;
      commit({ ...data, transactions, wants: data.wants.map(item => item.id === want.id ? { ...item, status } : item) });
    });
  }
  function askLocal() {
    const text = question.trim(); if (!text) return;
    let answer = `This month: income ${money(summary.income)}, spending ${money(summary.spending)}, net savings ${money(summary.saved)}.`;
    if (/categor|most|biggest|where/i.test(text)) answer = summary.byCategory.length ? summary.byCategory.map(item => `${item.name}: ${money(item.amount)}`).join('\n') : 'No expenses recorded this month.';
    else if (/goal/i.test(text)) answer = data.goals.length ? data.goals.map(goal => `${goal.name}: ${money(goal.saved_amount)} of ${money(goal.target_amount)} (${goal.status})`).join('\n') : 'No goals recorded.';
    else if (/bucket|budget/i.test(text)) answer = Object.keys(bucketNames).map(type => `${bucketNames[type]}: ${money(allocation(type) - spent(type))} left`).join('\n');
    setMessages(previous => [...previous, { id: generateId(), role: 'you', text }, { id: generateId(), role: 'local', text: answer }]); setQuestion('');
  }
  const rows = items => items.map(item => {
    const category = categories.find(candidate => candidate.id === item.category_id);
    return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Edit ${item.merchant_name} transaction`} onPress={() => open('detail', { ...item, categoryId: item.category_id })} style={styles.transaction}><View style={[styles.categoryIcon, { backgroundColor: `${category?.color || '#6B7280'}15` }]}><Ionicons name={category?.icon || 'receipt-outline'} size={22} color={category?.color || palette.muted} /></View><View style={styles.grow}><Text style={styles.rowTitle}>{item.merchant_name}</Text><Text style={styles.small}>{item.category_name || 'Other'} · {new Date(item.transaction_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {item.payment_mode}</Text></View><Text style={[styles.amount, { color: item.type === 'credit' ? palette.green : palette.ink }]}>{item.type === 'credit' ? '+' : '-'}{money(item.amount)}</Text></Pressable>;
  });
  const stats = <View style={styles.stats}><Stat label="Income" value={summary.income} color={palette.green} /><Stat label="Spent" value={summary.spending} /><Stat label="Saved" value={summary.saved} color={summary.saved < 0 ? palette.red : palette.purple} /></View>;
  const monthPicker = <View style={styles.monthPicker}><IconButton icon="chevron-back" label="Previous month" onPress={() => setDate(new Date(date.getFullYear(), date.getMonth() - 1, 1))} /><Text style={styles.monthText}>{date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Text><IconButton icon="chevron-forward" label="Next month" onPress={() => setDate(new Date(date.getFullYear(), date.getMonth() + 1, 1))} /></View>;
  const modalTitle = { transaction: 'Add Transaction', goal: 'New Goal', deposit: 'Add savings', want: 'Impulse Firewall', sms: 'Import SMS text', settings: 'Income & buckets', onboarding: 'Income & buckets', backup: 'Restore backup', detail: 'Transaction', delete: 'Delete transaction' }[modal];

  return <SafeAreaProvider><SafeAreaView style={styles.root} edges={['top', 'bottom']}><View style={styles.app}>
    <View style={styles.header}><View style={styles.headerTitle}>{!tabs.some(tab => tab[0] === screen) && <IconButton icon="arrow-back" label="Back to settings" onPress={() => setScreen('settings')} />}<View style={styles.brandIcon}><Ionicons name="wallet-outline" size={23} color={palette.purple} /></View><View style={styles.grow}><Text style={styles.title}>{titles[screen]}</Text>{screen === 'home' && <Text style={styles.small}>Hello, {data.settings.displayName || 'Friend'}</Text>}{screen === 'chat' && <Text style={styles.small}>Local</Text>}</View></View><IconButton icon="add" label="Add transaction" onPress={newTransaction} /></View>
    {notice !== '' && <View style={styles.notice}><Text style={styles.grow}>{notice}</Text><IconButton icon="close" label="Dismiss notice" onPress={() => setNotice('')} /></View>}
    {error !== '' && !modal && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {!data.settings.onboardingDone && <View style={styles.setup}><Text style={styles.sectionTitle}>Your Buckets</Text><Button icon="settings-outline" onPress={() => open('onboarding', { displayName: '', monthlyIncome: '', ...data.settings.allocations })}>Set income & buckets</Button></View>}
      {['home', 'transactions', 'summary', 'settings', 'investments'].includes(screen) && monthPicker}
      {screen === 'home' && <>{stats}<Section title="Your Buckets" action={<IconButton icon="options-outline" label="Edit buckets" onPress={openSettings} />}><View style={styles.bucketGrid}>{Object.entries(bucketNames).map(([type, name], index) => <View key={type} style={styles.bucket}><View style={styles.inline}><Ionicons name={['home-outline', 'happy-outline', 'flag-outline', 'shield-checkmark-outline'][index]} size={21} color={[palette.purple, '#D45D23', palette.green, '#2881B8'][index]} /><Text style={styles.rowTitle}>{name}</Text></View><Text style={styles.bucketAmount}>{money(allocation(type) - spent(type))}</Text><Text style={styles.small}>{money(spent(type))} spent / {money(allocation(type))}</Text><Progress value={allocation(type) ? spent(type) / allocation(type) * 100 : 0} color={spent(type) > allocation(type) ? palette.red : palette.purple} /></View>)}</View></Section><Section title="Recent transactions" action={<Button secondary onPress={() => setScreen('transactions')}>View all</Button>}>{monthly.length ? rows(monthly.slice(0, 5)) : <Empty text="No transactions this month" />}</Section><View style={styles.actions}><Button icon="add" onPress={newTransaction}>Add transaction</Button><Button secondary icon="mail-outline" onPress={() => open('sms', { text: '' })}>Import SMS text</Button></View></>}
      {screen === 'transactions' && <><Field label="Search transactions" value={search} onChangeText={setSearch} placeholder="Merchant, category or amount" /><View style={styles.chips}>{[['all', 'All'], ['debit', 'Expenses'], ['credit', 'Income']].map(([value, label]) => <Pressable accessibilityRole="button" accessibilityState={{ selected: filter === value }} key={value} style={[styles.chip, filter === value && styles.selectedChip]} onPress={() => setFilter(value)}><Text style={styles.rowTitle}>{label}</Text></Pressable>)}</View><Section title={`${visible.length} transactions`} action={<IconButton icon="mail-outline" label="Import SMS text" onPress={() => open('sms', { text: '' })} />}>{visible.length ? rows(visible) : <Empty text="No matching transactions" />}</Section></>}
      {screen === 'goals' && <Section title="Your goals" action={<Button icon="add" onPress={() => open('goal', { name: '', amount: '', monthly: '' })}>New goal</Button>}>{data.goals.length ? data.goals.map(goal => <View key={goal.id} style={styles.goal}><View style={styles.inline}><Ionicons name="flag-outline" size={24} color={palette.purple} /><Text style={[styles.rowTitle, styles.grow]}>{goal.name}</Text><Text style={styles.small}>{goal.status}</Text></View><View style={styles.heading}><Text style={styles.bucketAmount}>{money(goal.saved_amount)}</Text><Text style={styles.muted}>of {money(goal.target_amount)}</Text></View><Progress value={goal.saved_amount / goal.target_amount * 100} color={goal.status === 'achieved' ? palette.green : palette.purple} /><View style={styles.actions}><Button disabled={goal.status !== 'active'} icon="add" onPress={() => open('deposit', { id: goal.id, name: goal.name, amount: '' })}>Add savings</Button>{['active', 'paused'].includes(goal.status) && <Button secondary onPress={() => act(() => commit({ ...data, goals: data.goals.map(item => item.id === goal.id ? { ...item, status: item.status === 'paused' ? 'active' : 'paused' } : item) }))}>{goal.status === 'paused' ? 'Resume' : 'Pause'}</Button>}</View><Text style={styles.small}>{data.deposits.filter(deposit => deposit.goal_id === goal.id).length} deposits</Text></View>) : <Empty icon="flag-outline" text="No goals yet" />}</Section>}
      {screen === 'summary' && <>{stats}<Section title="Spending by category">{summary.byCategory.length ? summary.byCategory.map(item => <View key={item.name} style={styles.chartRow}><View style={styles.heading}><Text style={styles.rowTitle}>{item.name}</Text><Text style={styles.amount}>{money(item.amount)}</Text></View><Progress value={item.amount / summary.spending * 100} color={categories.find(category => category.name === item.name)?.color} /></View>) : <Empty icon="bar-chart-outline" text="No spending recorded this month" />}</Section><Section title="Monthly activity"><Text style={styles.rowTitle}>{summary.count} transactions</Text><Text style={styles.muted}>Savings rate: {summary.income ? Math.round(summary.saved / summary.income * 100) : 0}%</Text></Section></>}
      {screen === 'wants' && <><View style={styles.heading}><Text style={styles.rowTitle}>Skipped purchases: {money(data.wants.filter(want => want.status === 'skipped').reduce((total, want) => total + want.amount, 0))}</Text><IconButton icon="add" label="Add wanted item" onPress={() => open('want', { name: '', amount: '', reason: '' })} /></View>{data.wants.length ? [...data.wants].reverse().map(want => { const remaining = Math.max(0, want.created_at + cooldown - clock); return <View key={want.id} style={styles.goal}><View style={styles.heading}><Text style={styles.rowTitle}>{want.name}</Text><Text style={styles.amount}>{money(want.amount)}</Text></View>{want.reason !== '' && <Text style={styles.muted}>{want.reason}</Text>}<Text style={styles.timer}>{want.status === 'waiting' ? remaining > 0 ? `${Math.floor(remaining / 3600000)}h ${Math.ceil(remaining % 3600000 / 60000)}m left` : 'Ready' : want.status === 'bought' ? 'Bought' : 'Skipped'}</Text>{want.status === 'waiting' && <View style={styles.actions}><Button secondary onPress={() => finishWant(want, 'skipped')}>Skip it</Button><Button disabled={remaining > 0} onPress={() => finishWant(want, 'bought')}>Still want it</Button></View>}</View>; }) : <Empty icon="cart-outline" text="Your want list is empty" />}</>}
      {screen === 'settings' && <>{stats}<Section title={data.settings.displayName || 'Your profile'}><Text style={styles.bucketAmount}>{money(data.settings.monthlyIncome)}<Text style={styles.small}> /month</Text></Text><Button secondary icon="options-outline" onPress={openSettings}>Edit income & buckets</Button></Section><Section title="Explore">{[['chat', 'Budget assistant', 'chatbubble-outline'], ['subscriptions', 'Subscriptions', 'repeat-outline'], ['investments', 'Future Me', 'trending-up-outline'], ['achievements', 'Achievements', 'trophy-outline']].map(([value, label, icon]) => <Pressable accessibilityRole="button" key={value} style={styles.menuRow} onPress={() => setScreen(value)}><Ionicons name={icon} size={22} color={palette.purple} /><Text style={[styles.rowTitle, styles.grow]}>{label}</Text><Ionicons name="chevron-forward" size={19} color={palette.muted} /></Pressable>)}</Section><Section title="Data"><View style={styles.actions}><Button disabled={busy} icon="download-outline" onPress={exportBackup}>Export backup</Button><Button disabled={busy} secondary icon="cloud-upload-outline" onPress={chooseBackup}>Import backup</Button></View><Button secondary onPress={() => open('backup', { text: '' })}>Paste backup JSON</Button></Section><Section title="About"><Text style={styles.muted}>Trackit Recovered · 1.0.0</Text><Text style={styles.small}>{Platform.OS === 'web' ? 'Browser storage' : 'SQLite · on device'}</Text></Section></>}
      {screen === 'chat' && <><View style={styles.chat}>{messages.length ? messages.map(message => <View key={message.id} style={[styles.message, message.role === 'you' && styles.yourMessage]}><Text style={styles.label}>{message.role === 'you' ? 'You' : 'Local budget summary'}</Text><Text style={styles.body}>{message.text}</Text></View>) : <Empty icon="chatbubble-outline" text="No messages yet" />}</View><Field label="Message" value={question} onChangeText={setQuestion} placeholder="This month's spending" /><Button icon="send-outline" onPress={askLocal}>Send</Button></>}
      {screen === 'subscriptions' && <Section title="Recurring merchants">{(() => { const groups = data.transactions.filter(item => item.type === 'debit').reduce((result, item) => { const key = item.merchant_name.toLowerCase(); (result[key] ||= []).push(item); return result; }, Object.create(null)); const recurring = Object.entries(groups).filter(([, items]) => { if (items.length < 2) return false; const dates = items.map(item => item.transaction_date).sort((first, second) => first - second); const days = (dates[dates.length - 1] - dates[0]) / 86400000 / (dates.length - 1); return days >= 5 && days <= 370 && items.every(item => Math.abs(item.amount - items[0].amount) <= items[0].amount * 0.1); }); return recurring.length ? recurring.map(([name, items]) => <View key={name} style={styles.menuRow}><Ionicons name="repeat-outline" size={23} color={palette.purple} /><View style={styles.grow}><Text style={styles.rowTitle}>{items[0].merchant_name}</Text><Text style={styles.small}>{items.length} similar payments · estimated</Text></View><Text style={styles.amount}>{money(items[0].amount)}</Text></View>) : <Empty icon="repeat-outline" text="No recurring payments detected" />; })()}</Section>}
      {screen === 'investments' && <><Section title="Future Me"><Stat label="Savings bucket allocation" value={allocation('savings')} color={palette.green} /><Stat label="Net recorded savings this month" value={summary.saved} /></Section><Section title="Goal savings"><Stat label="Total saved toward goals" value={data.goals.reduce((total, goal) => total + goal.saved_amount, 0)} color={palette.purple} /></Section></>}
      {screen === 'achievements' && <Section title="Your progress">{[[data.transactions.length > 0, 'First transaction', `${data.transactions.length} recorded`], [data.goals.length > 0, 'A goal in sight', `${data.goals.length} goals`], [data.goals.some(goal => goal.status === 'achieved'), 'Goal achieved', `${data.goals.filter(goal => goal.status === 'achieved').length} achieved`], [data.wants.some(want => want.status === 'skipped'), 'Impulse Firewall', `${data.wants.filter(want => want.status === 'skipped').length} purchases skipped`]].map(([earned, name, detail]) => <View key={name} style={styles.menuRow}><Ionicons name={earned ? 'trophy' : 'lock-closed-outline'} size={26} color={earned ? '#D69A18' : '#AAA1C7'} /><View><Text style={styles.rowTitle}>{name}</Text><Text style={styles.small}>{detail}</Text></View></View>)}</Section>}
    </ScrollView>
    <View style={styles.tabBar}>{tabs.map(([value, label, icon]) => <Pressable key={value} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: screen === value }} onPress={() => { setScreen(value); setError(''); }} style={[styles.tab, screen === value && styles.activeTab]}><Ionicons name={icon} size={22} color={screen === value ? palette.purple : palette.muted} /><Text style={[styles.tabLabel, { color: screen === value ? palette.purple : palette.muted }]}>{label}</Text></Pressable>)}</View>
    <Modal visible={modal !== null} transparent animationType="fade" onRequestClose={() => setModal(null)}><View style={styles.overlay}><View style={styles.modal}><View style={styles.heading}><Text style={styles.sectionTitle}>{modalTitle}</Text><IconButton icon="close" label="Close dialog" onPress={() => setModal(null)} /></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.modalContent}>
      {modal === 'transaction' && <><View style={styles.chips}>{[['debit', 'Expense'], ['credit', 'Income']].map(([value, label]) => <Pressable accessibilityRole="button" key={value} style={[styles.chip, form.type === value && styles.selectedChip]} onPress={() => setForm(previous => ({ ...previous, type: value, categoryId: value === 'credit' ? 'cat-11' : 'cat-01' }))}><Text style={styles.rowTitle}>{label}</Text></Pressable>)}</View><Field label="Amount (INR)" numeric value={form.amount} onChangeText={field('amount')} /><Field label="Merchant" value={form.merchant} onChangeText={field('merchant')} /><Field label="Payment mode" value={form.paymentMode} onChangeText={field('paymentMode')} /></>}
      {['transaction', 'detail'].includes(modal) && <><Text style={styles.label}>Category</Text><View style={styles.chips}>{categories.map(category => <Pressable accessibilityRole="button" accessibilityState={{ selected: form.categoryId === category.id }} key={category.id} style={[styles.chip, form.categoryId === category.id && styles.selectedChip]} onPress={() => field('categoryId')(category.id)}><Ionicons name={category.icon} size={17} color={category.color} /><Text style={styles.chipText}>{category.name}</Text></Pressable>)}</View></>}
      {modal === 'detail' && <><Text style={styles.bucketAmount}>{money(form.amount)}</Text><Text style={styles.body}>{form.merchant_name}</Text><Text style={styles.muted}>{new Date(form.transaction_date).toLocaleString('en-IN')}</Text><Button secondary icon="trash-outline" onPress={() => open('delete', { ...form })}>Delete transaction</Button></>}
      {modal === 'delete' && <><Text style={styles.body}>Delete {form.merchant_name} ({money(form.amount)})?</Text><Button icon="trash-outline" onPress={() => act(() => { commit({ ...data, transactions: data.transactions.filter(item => item.id !== form.id) }); setModal(null); })}>Confirm deletion</Button></>}
      {['goal', 'want'].includes(modal) && <><Field label={modal === 'goal' ? 'Goal name' : 'Item name'} value={form.name} onChangeText={field('name')} /><Field label="Amount (INR)" numeric value={form.amount} onChangeText={field('amount')} />{modal === 'goal' ? <Field label="Monthly savings (optional)" numeric value={form.monthly} onChangeText={field('monthly')} /> : <Field label="Why do you want it? (optional)" value={form.reason} onChangeText={field('reason')} />}</>}
      {modal === 'deposit' && <><Text style={styles.rowTitle}>{form.name}</Text><Field label="Savings amount (INR)" numeric value={form.amount} onChangeText={field('amount')} /></>}
      {modal === 'sms' && <Field label="Transaction SMS" multiline value={form.text} onChangeText={field('text')} />}
      {modal === 'backup' && <><Text style={styles.error}>Restoring replaces this app's current local data. Export a backup first.</Text><Field label="Backup JSON" multiline value={form.text} onChangeText={field('text')} /></>}
      {['settings', 'onboarding'].includes(modal) && <><Field label="Your name" value={form.displayName} onChangeText={field('displayName')} /><Field label="Monthly income (INR)" numeric value={form.monthlyIncome} onChangeText={field('monthlyIncome')} />{Object.entries(bucketNames).map(([key, label]) => <Field key={key} label={`${label} (%)`} numeric value={form[key]} onChangeText={field(key)} />)}<Text style={styles.muted}>Total: {Object.keys(bucketNames).reduce((total, key) => total + (Number(form[key]) || 0), 0)}%</Text></>}
      {error !== '' && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}{modal !== 'delete' && <Button icon="checkmark-outline" onPress={saveForm}>{modal === 'want' ? 'Start 48h Timer' : modal === 'sms' ? 'Import transaction' : modal === 'backup' ? 'Confirm restore' : 'Save'}</Button>}
    </ScrollView></View></View></Modal>
  </View></SafeAreaView></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background }, app: { flex: 1, width: '100%', maxWidth: 1100, alignSelf: 'center' },
  header: { minHeight: 86, paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: palette.line }, headerTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }, brandIcon: { width: 44, height: 44, backgroundColor: '#EDE7FF', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }, title: { fontSize: 25, fontWeight: '800', color: palette.ink, letterSpacing: 0 }, grow: { flex: 1, minWidth: 0 },
  content: { padding: 20, paddingBottom: 36 }, body: { fontSize: 15, color: palette.ink, lineHeight: 23 }, muted: { fontSize: 13, color: palette.muted, lineHeight: 20 }, small: { fontSize: 11, color: palette.muted, lineHeight: 17 }, section: { marginTop: 25 }, heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 14 }, sectionTitle: { fontSize: 18, color: palette.ink, fontWeight: '700', flexShrink: 1 }, rowTitle: { fontSize: 14, color: palette.ink, fontWeight: '600', flexShrink: 1 }, iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  button: { minHeight: 43, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: palette.purple, borderRadius: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }, buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', flexShrink: 1 }, secondary: { backgroundColor: '#EFEAFF' }, field: { marginBottom: 15 }, label: { color: palette.ink, fontSize: 12, fontWeight: '600', marginBottom: 7 }, input: { minHeight: 45, paddingHorizontal: 12, paddingVertical: 11, borderWidth: 1, borderColor: palette.line, borderRadius: 7, backgroundColor: '#FFFFFF', color: palette.ink, fontSize: 15 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, paddingVertical: 20, borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.line, gap: 12 }, stat: { flex: 1, minWidth: 88, gap: 5 }, statValue: { fontSize: 21, fontWeight: '800', flexShrink: 1 }, monthPicker: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', marginTop: 2 }, monthText: { width: 150, textAlign: 'center', color: palette.ink, fontSize: 14, fontWeight: '600' },
  bucketGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, bucket: { flexGrow: 1, flexBasis: '45%', minWidth: 135, paddingVertical: 16, borderBottomWidth: 1, borderColor: palette.line }, bucketAmount: { fontSize: 24, fontWeight: '700', color: palette.ink, marginVertical: 10 }, inline: { flexDirection: 'row', alignItems: 'center', gap: 9 }, track: { width: '100%', height: 6, backgroundColor: '#EAE6F3', borderRadius: 3, overflow: 'hidden', marginTop: 12 }, fill: { height: 6, borderRadius: 3 },
  transaction: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 15, borderBottomWidth: 1, borderColor: palette.line }, categoryIcon: { width: 40, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }, amount: { fontSize: 14, fontWeight: '700', color: palette.ink, flexShrink: 1 }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 16 }, empty: { minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }, chip: { minHeight: 35, paddingVertical: 8, paddingHorizontal: 11, borderWidth: 1, borderColor: palette.line, borderRadius: 6, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 6 }, selectedChip: { backgroundColor: '#EFEAFF', borderColor: '#B4A3F7' }, chipText: { fontSize: 12, color: palette.ink },
  goal: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: palette.line, borderRadius: 8, padding: 17, marginBottom: 14 }, chartRow: { paddingVertical: 15, borderBottomWidth: 1, borderColor: palette.line }, timer: { fontSize: 18, fontWeight: '700', color: palette.purple, marginVertical: 14 }, menuRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: palette.line, paddingVertical: 13 }, setup: { paddingVertical: 16, gap: 12, borderBottomWidth: 1, borderColor: palette.line },
  tabBar: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderColor: palette.line, minHeight: 66 }, tab: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, gap: 4 }, activeTab: { borderTopWidth: 2, borderTopColor: palette.purple }, tabLabel: { fontSize: 10, fontWeight: '600' }, overlay: { flex: 1, backgroundColor: '#1A1A2E66', padding: 16, justifyContent: 'center', alignItems: 'center' }, modal: { width: '100%', maxWidth: 520, maxHeight: '90%', backgroundColor: palette.background, borderRadius: 8, padding: 18 }, modalContent: { paddingBottom: 12 }, error: { color: palette.red, fontSize: 13, lineHeight: 20, marginVertical: 12 }, notice: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E7F5EF', paddingLeft: 16, marginHorizontal: 20, borderRadius: 6 }, chat: { minHeight: 220 }, message: { padding: 15, borderBottomWidth: 1, borderColor: palette.line, marginBottom: 9 }, yourMessage: { backgroundColor: '#EFEAFF', borderRadius: 7 },
});