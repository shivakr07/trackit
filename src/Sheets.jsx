import React, { useState } from 'react';
import { View } from 'react-native';
import { addGoal, addTransaction, addWant, changeCategory, depositToGoal, importMessage, removeTransaction } from './actions.js';
import { suggestCategory, learnedCategory } from './categories.js';
import { money } from './domain.js';
import { fullAmount, groupOf } from './group.js';
import { useTheme } from './theme.js';
import { Button, Field, Segmented, Sheet, Txt } from './ui.jsx';
import CategoryPicker from './CategoryPicker.jsx';
import NewCategory from './NewCategory.jsx';
import { ResetSheet, StartSheet } from './TrackingSheets.jsx';
import ReviewSheet from './ReviewSheet.jsx';
import ConsentSheet from './ConsentSheet.jsx';
import { DailySheet, PlanSheet } from './PlanSheets.jsx';

function FormSheet({ title, action, kind, locked = false, onClose, onSubmit, children }) {
  const theme = useTheme();
  const [error, setError] = useState('');
  const submit = () => {
    try { onSubmit(); onClose(); } catch (failure) { setError(failure.message); }
  };
  return (
    <Sheet visible title={title} onClose={onClose} footer={!locked && <Button kind={kind} onPress={submit}>{action}</Button>}>
      {children}
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginBottom: 8 }}>{error}</Txt>}
    </Sheet>
  );
}

function useForm(initial) {
  const [form, setForm] = useState(initial);
  return [form, key => value => setForm(previous => ({ ...previous, [key]: value })), setForm];
}

function TransactionSheet({ data, commit, onClose }) {
  const [form, field, setForm] = useForm({ type: 'debit', categoryId: 'cat-01', amount: '', merchant: '', group: null });
  const [chosen, setChosen] = useState(false);
  const [adding, setAdding] = useState(false);
  const suggested = !chosen && learnedCategory(data, form.merchant, form.type);
  const setMerchant = merchant => setForm(previous => {
    const guess = suggestCategory(data, merchant, previous.type);
    return { ...previous, merchant, ...(!chosen && { categoryId: guess.id === 'cat-12' ? 'cat-01' : guess.id }) };
  });
  return (
    <FormSheet title="Add transaction" action="Save" locked={adding} onClose={onClose} onSubmit={() => commit(current => addTransaction(current, form))}>
      <View style={{ marginBottom: 16 }}>
        <Segmented label="Type" options={[['debit', 'Expense'], ['credit', 'Income']]} value={form.type} onChange={type => { setChosen(false); setForm(previous => ({ ...previous, type, group: null, categoryId: learnedCategory(data, previous.merchant, type)?.id || (type === 'credit' ? 'cat-11' : 'cat-01') })); }} />
      </View>
      <Field label="Amount" numeric value={form.amount} onChangeText={field('amount')} placeholder="₹0" />
      <Field label={form.type === 'credit' ? 'Received from' : 'Paid to'} value={form.merchant} onChangeText={setMerchant} />
      <CategoryPicker data={data} commit={commit} onAdding={setAdding} hint={suggested ? 'Suggested from last time' : ''} value={form.categoryId} onChange={categoryId => { setChosen(true); field('categoryId')(categoryId); }} total={Number(String(form.amount).replaceAll(',', '')) || 0} group={form.group} onGroupChange={form.type === 'debit' ? field('group') : undefined} />
    </FormSheet>
  );
}

function DetailSheet({ item, data, commit, onClose }) {
  const theme = useTheme();
  const [categoryId, setCategoryId] = useState(item.category_id);
  const [group, setGroup] = useState(groupOf(item));
  const [confirming, setConfirming] = useState(false);
  const [adding, setAdding] = useState(false);
  if (confirming) {
    return (
      <FormSheet title="Delete transaction?" action="Delete" kind="danger" onClose={onClose} onSubmit={() => commit(data => removeTransaction(data, item.id))}>
        <Txt style={{ marginBottom: 18 }}>{item.merchant_name}, {money(item.amount)}. This can't be undone.</Txt>
      </FormSheet>
    );
  }
  return (
    <FormSheet title={item.merchant_name} action="Save" locked={adding} onClose={onClose} onSubmit={() => commit(current => changeCategory(current, item.id, categoryId, group))}>
      <Txt size="title" color={item.type === 'credit' ? theme.green : theme.ink}>{item.type === 'credit' ? '+' : '-'}{money(item.amount)}</Txt>
      <Txt color={theme.muted} style={{ marginBottom: 18 }}>{new Date(item.transaction_date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</Txt>
      <CategoryPicker data={data} commit={commit} onAdding={setAdding} value={categoryId} onChange={setCategoryId} total={fullAmount(item)} group={group} onGroupChange={item.type === 'debit' ? setGroup : undefined} />
      {!adding && <Button kind="danger" icon="trash-outline" onPress={() => setConfirming(true)}>Delete transaction</Button>}
    </FormSheet>
  );
}

function GoalSheet({ commit, onClose }) {
  const [form, field] = useForm({ name: '', amount: '', monthly: '' });
  return (
    <FormSheet title="New goal" action="Save" onClose={onClose} onSubmit={() => commit(data => addGoal(data, form))}>
      <Field label="What are you saving for?" value={form.name} onChangeText={field('name')} />
      <Field label="Total amount you need" numeric value={form.amount} onChangeText={field('amount')} placeholder="₹0" />
      <Field label="How much to save each month (optional)" numeric value={form.monthly} onChangeText={field('monthly')} placeholder="₹0" />
    </FormSheet>
  );
}

function DepositSheet({ goal, commit, onClose }) {
  const [amount, setAmount] = useState('');
  return (
    <FormSheet title={`Save for ${goal.name}`} action="Add savings" onClose={onClose} onSubmit={() => commit(data => depositToGoal(data, goal.id, amount))}>
      <Field label="How much did you save?" numeric value={amount} onChangeText={setAmount} placeholder="₹0" />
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

function RestoreSheet({ backup, commit, onClose }) {
  return (
    <FormSheet title="Restore this backup?" action="Replace my data" kind="danger" onClose={onClose} onSubmit={() => commit(() => backup)}>
      <Txt style={{ marginBottom: 18 }}>It has {backup.transactions.length} transactions and {backup.goals.length} goals. Everything currently in the app will be replaced.</Txt>
    </FormSheet>
  );
}

const CategorySheet = ({ data, commit, onClose }) => <Sheet visible title="New category" onClose={onClose}><NewCategory data={data} commit={commit} onDone={onClose} /></Sheet>;

const sheets = { category: CategorySheet, start: StartSheet, reset: ResetSheet, review: ReviewSheet, transaction: TransactionSheet, detail: DetailSheet, goal: GoalSheet, deposit: DepositSheet, want: WantSheet, sms: MessageSheet, profile: PlanSheet, daily: DailySheet, restore: RestoreSheet, consent: ConsentSheet };

export default function Sheets({ sheet, ...rest }) {
  if (!sheet) return null;
  const Component = sheets[sheet.kind];
  return <Component {...sheet} {...rest} />;
}
