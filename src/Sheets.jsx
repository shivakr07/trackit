import React, { useState } from 'react';
import { View } from 'react-native';
import { addGoal, addTransaction, addWant, changeCategory, depositToGoal, importMessage, removeTransaction, saveProfile } from './actions.js';
import { bucketNames, categories, money } from './domain.js';
import { useTheme } from './theme.js';
import { Button, Chip, Field, Segmented, Sheet, Txt, styles } from './ui.jsx';
import ReviewSheet from './ReviewSheet.jsx';

function CategoryPicker({ value, onChange }) {
  const theme = useTheme();
  return (
    <View style={{ marginBottom: 18 }}>
      <Txt size="small" color={theme.muted} style={{ marginBottom: 8 }}>Category</Txt>
      <View style={styles.wrap}>
        {categories.map(category => <Chip key={category.id} selected={value === category.id} icon={category.icon} iconColor={category.color} onPress={() => onChange(category.id)}>{category.name}</Chip>)}
      </View>
    </View>
  );
}

function FormSheet({ title, action, kind, onClose, onSubmit, children }) {
  const theme = useTheme();
  const [error, setError] = useState('');
  const submit = () => {
    try { onSubmit(); onClose(); } catch (failure) { setError(failure.message); }
  };
  return (
    <Sheet visible title={title} onClose={onClose} footer={<Button kind={kind} onPress={submit}>{action}</Button>}>
      {children}
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginBottom: 8 }}>{error}</Txt>}
    </Sheet>
  );
}

function useForm(initial) {
  const [form, setForm] = useState(initial);
  return [form, key => value => setForm(previous => ({ ...previous, [key]: value })), setForm];
}

function TransactionSheet({ commit, onClose }) {
  const [form, field, setForm] = useForm({ type: 'debit', categoryId: 'cat-01', amount: '', merchant: '' });
  return (
    <FormSheet title="Add transaction" action="Save" onClose={onClose} onSubmit={() => commit(data => addTransaction(data, form))}>
      <View style={{ marginBottom: 16 }}>
        <Segmented label="Type" options={[['debit', 'Expense'], ['credit', 'Income']]} value={form.type} onChange={type => setForm(previous => ({ ...previous, type, categoryId: type === 'credit' ? 'cat-11' : 'cat-01' }))} />
      </View>
      <Field label="Amount" numeric value={form.amount} onChangeText={field('amount')} placeholder="₹0" />
      <Field label={form.type === 'credit' ? 'Received from' : 'Paid to'} value={form.merchant} onChangeText={field('merchant')} />
      <CategoryPicker value={form.categoryId} onChange={field('categoryId')} />
    </FormSheet>
  );
}

function DetailSheet({ item, commit, onClose }) {
  const theme = useTheme();
  const [categoryId, setCategoryId] = useState(item.category_id);
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <FormSheet title="Delete transaction?" action="Delete" kind="danger" onClose={onClose} onSubmit={() => commit(data => removeTransaction(data, item.id))}>
        <Txt style={{ marginBottom: 18 }}>{item.merchant_name}, {money(item.amount)}. This can't be undone.</Txt>
      </FormSheet>
    );
  }
  return (
    <FormSheet title={item.merchant_name} action="Save" onClose={onClose} onSubmit={() => commit(data => changeCategory(data, item.id, categoryId))}>
      <Txt size="title" color={item.type === 'credit' ? theme.green : theme.ink}>{item.type === 'credit' ? '+' : '-'}{money(item.amount)}</Txt>
      <Txt color={theme.muted} style={{ marginBottom: 18 }}>{new Date(item.transaction_date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</Txt>
      <CategoryPicker value={categoryId} onChange={setCategoryId} />
      <Button kind="danger" icon="trash-outline" onPress={() => setConfirming(true)}>Delete transaction</Button>
    </FormSheet>
  );
}

function GoalSheet({ commit, onClose }) {
  const [form, field] = useForm({ name: '', amount: '', monthly: '' });
  return (
    <FormSheet title="New goal" action="Save" onClose={onClose} onSubmit={() => commit(data => addGoal(data, form))}>
      <Field label="Goal name" value={form.name} onChangeText={field('name')} />
      <Field label="Target amount" numeric value={form.amount} onChangeText={field('amount')} placeholder="₹0" />
      <Field label="Monthly savings (optional)" numeric value={form.monthly} onChangeText={field('monthly')} placeholder="₹0" />
    </FormSheet>
  );
}

function DepositSheet({ goal, commit, onClose }) {
  const [amount, setAmount] = useState('');
  return (
    <FormSheet title={`Save for ${goal.name}`} action="Add savings" onClose={onClose} onSubmit={() => commit(data => depositToGoal(data, goal.id, amount))}>
      <Field label="Amount" numeric value={amount} onChangeText={setAmount} placeholder="₹0" />
    </FormSheet>
  );
}

function WantSheet({ commit, onClose }) {
  const [form, field] = useForm({ name: '', amount: '', reason: '' });
  return (
    <FormSheet title="What do you want?" action="Start 48-hour timer" onClose={onClose} onSubmit={() => commit(data => addWant(data, form))}>
      <Field label="Item name" value={form.name} onChangeText={field('name')} />
      <Field label="Price" numeric value={form.amount} onChangeText={field('amount')} placeholder="₹0" />
      <Field label="Why do you want it? (optional)" value={form.reason} onChangeText={field('reason')} />
    </FormSheet>
  );
}

function MessageSheet({ commit, onClose }) {
  const [text, setText] = useState('');
  return (
    <FormSheet title="Paste a bank message" action="Add transaction" onClose={onClose} onSubmit={() => commit(data => importMessage(data, text))}>
      <Field label="Message" multiline value={text} onChangeText={setText} />
    </FormSheet>
  );
}

function ProfileSheet({ data, commit, onClose }) {
  const theme = useTheme();
  const { displayName, monthlyIncome, allocations } = data.settings;
  const [form, field] = useForm({ displayName, monthlyIncome: monthlyIncome ? String(monthlyIncome) : '', ...allocations });
  const total = Object.keys(bucketNames).reduce((sum, key) => sum + (Number(form[key]) || 0), 0);
  return (
    <FormSheet title="Your month" action="Save" onClose={onClose} onSubmit={() => commit(current => saveProfile(current, form))}>
      <Field label="Your name" value={form.displayName} onChangeText={field('displayName')} />
      <Field label="Monthly salary" numeric value={form.monthlyIncome} onChangeText={field('monthlyIncome')} placeholder="₹0" />
      {Object.entries(bucketNames).map(([key, label]) => <Field key={key} label={`${label} (%)`} numeric value={form[key]} onChangeText={field(key)} />)}
      <Txt color={total === 100 ? theme.green : theme.red} style={{ marginBottom: 12 }}>Total: {total}% of 100%</Txt>
    </FormSheet>
  );
}

function RestoreSheet({ backup, commit, onClose }) {
  return (
    <FormSheet title="Restore this backup?" action="Replace my data" kind="danger" onClose={onClose} onSubmit={() => commit(() => backup)}>
      <Txt style={{ marginBottom: 18 }}>It has {backup.transactions.length} transactions and {backup.goals.length} goals. Everything currently in the app will be replaced.</Txt>
    </FormSheet>
  );
}

const sheets = { review: ReviewSheet, transaction: TransactionSheet, detail: DetailSheet, goal: GoalSheet, deposit: DepositSheet, want: WantSheet, sms: MessageSheet, profile: ProfileSheet, restore: RestoreSheet };

export default function Sheets({ sheet, ...rest }) {
  if (!sheet) return null;
  const Component = sheets[sheet.kind];
  return <Component {...sheet} {...rest} />;
}
