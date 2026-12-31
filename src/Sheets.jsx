import React, { useState } from 'react';
import { View } from 'react-native';
import { addGoal, addTransaction, addWant, depositToGoal, editTransaction, importMessage, removeTransaction } from './actions.js';
import { suggestCategory, learnedCategory } from './categories.js';
import { money } from './domain.js';
import { fullAmount, groupOf } from './group.js';
import { useTheme } from './theme.js';
import { dayInput, paymentTime } from './tracking.js';
import { Button, Field, Segmented, Sheet, Txt } from './ui.jsx';
import CategoryPicker from './CategoryPicker.jsx';
import { EmiCheckSheet, LoanSheet } from './EmiSheets.jsx';
import { ExploreSheet, LearnSheet } from './Explore.jsx';
import { FriendSheet } from './Friends.jsx';
import ProblemSheet from './ProblemSheet.jsx';
import { FamilyItemSheet, FamilyShareSheet } from './screens/Family.jsx';
import { DayField } from './PaymentParts.jsx';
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

const amountOf = text => Number(String(text).replaceAll(',', '')) || 0;
const typeOptions = [['debit', 'Expense'], ['credit', 'Income']];
const dateOf = (text, original) => { try { return paymentTime(text, original); } catch { return original; } };

function TransactionSheet({ data, all, commit, onClose }) {
  const [form, field, setForm] = useForm({ type: 'debit', categoryId: 'cat-01', amount: '', merchant: '', day: dayInput(Date.now()), group: null, forId: null });
  const [chosen, setChosen] = useState(false);
  const [adding, setAdding] = useState(false);
  const suggested = !chosen && learnedCategory(data, form.merchant, form.type);
  const setMerchant = merchant => setForm(previous => {
    const guess = suggestCategory(data, merchant, previous.type);
    return { ...previous, merchant, ...(!chosen && { categoryId: guess.id === 'cat-12' ? 'cat-01' : guess.id }) };
  });
  return (
    <FormSheet title="Add transaction" action="Save" locked={adding} onClose={onClose} onSubmit={() => commit(current => addTransaction(current, { ...form, date: paymentTime(form.day) }))}>
      <View style={{ marginBottom: 16 }}>
        <Segmented label="Type" options={typeOptions} value={form.type} onChange={type => { setChosen(false); setForm(previous => ({ ...previous, type, group: null, categoryId: learnedCategory(data, previous.merchant, type)?.id || (type === 'credit' ? 'cat-11' : 'cat-01') })); }} />
      </View>
      <Field label="Amount" numeric value={form.amount} onChangeText={field('amount')} placeholder="₹0" />
      <Field label={form.type === 'credit' ? 'Received from' : 'Paid to'} value={form.merchant} onChangeText={setMerchant} />
      <DayField value={form.day} onChange={field('day')} />
      <CategoryPicker data={data} all={all} commit={commit} type={form.type} date={dateOf(form.day, Date.now())} onAdding={setAdding} hint={suggested ? 'Suggested from last time' : ''} value={form.categoryId} onChange={categoryId => { setChosen(true); field('categoryId')(categoryId); }} total={amountOf(form.amount)} group={form.group} onGroupChange={field('group')} forId={form.forId} onForChange={field('forId')} />
    </FormSheet>
  );
}

function DetailSheet({ item, data, all, commit, notify, open, onClose }) {
  const theme = useTheme();
  // The list shows amounts after money back, so edit the saved one.
  const [saved] = useState(() => all.transactions.find(({ id }) => id === item.id));
  const [form, field, setForm] = useForm({ type: saved.type, amount: String(fullAmount(saved)), merchant: saved.merchant_name, day: dayInput(saved.transaction_date), categoryId: saved.category_id, group: groupOf(saved), forId: saved.for_id || null });
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const save = () => {
    commit(current => editTransaction(current, saved.id, { ...form, date: paymentTime(form.day, saved.transaction_date) }));
    notify('Payment updated.', true);
  };
  const remove = () => {
    commit(current => removeTransaction(current, saved.id));
    notify(`${saved.merchant_name} deleted.`, true);
    onClose();
  };
  return (
    <FormSheet title={saved.merchant_name} action="Save" locked={adding} onClose={onClose} onSubmit={save}>
      {editing ? (
        <>
          <View style={{ marginBottom: 16 }}><Segmented label="Type" options={typeOptions} value={form.type} onChange={type => setForm(previous => ({ ...previous, type, group: null, forId: null, categoryId: type === saved.type ? saved.category_id : type === 'credit' ? 'cat-11' : 'cat-12' }))} /></View>
          <Field label={form.group ? 'Full bill' : 'Amount'} numeric value={form.amount} onChangeText={field('amount')} placeholder="₹0" />
          <Field label={form.type === 'credit' ? 'Received from' : 'Paid to'} value={form.merchant} onChangeText={field('merchant')} />
          <DayField value={form.day} onChange={field('day')} />
        </>
      ) : (
        <>
          <Txt size="title" color={saved.type === 'credit' ? theme.green : theme.ink}>{saved.type === 'credit' ? '+' : '-'}{money(saved.amount)}</Txt>
          <Txt color={theme.muted}>{new Date(saved.transaction_date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</Txt>
          {item.returned > 0 && <Txt color={theme.green}>{money(item.returned)} came back</Txt>}
          <Button kind="secondary" icon="create-outline" style={{ marginTop: 14, marginBottom: 18 }} onPress={() => setEditing(true)}>Fix amount, name or date</Button>
        </>
      )}
      <CategoryPicker data={data} all={all} commit={commit} type={form.type} date={dateOf(form.day, saved.transaction_date)} onAdding={setAdding} value={form.categoryId} onChange={field('categoryId')} total={amountOf(form.amount)} group={form.group} onGroupChange={field('group')} forId={form.forId} onForChange={field('forId')} />
      {!adding && <Button kind="danger" icon="trash-outline" onPress={remove}>Delete transaction</Button>}
      {!adding && saved.type === 'debit' && <Button kind="plain" onPress={() => open('problem', { item: saved })}>Fraud or wrong payment?</Button>}
    </FormSheet>
  );
}

function GoalSheet({ initial, commit, onClose }) {
  const [form, field] = useForm(initial || { name: '', amount: '', monthly: '' });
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

const sheets = { explore: ExploreSheet, learn: LearnSheet, problem: ProblemSheet, emicheck: EmiCheckSheet, loan: LoanSheet, familyitem: FamilyItemSheet, familyshare: FamilyShareSheet, friend: FriendSheet, category: CategorySheet, start: StartSheet, reset: ResetSheet, review: ReviewSheet, transaction: TransactionSheet, detail: DetailSheet, goal: GoalSheet, deposit: DepositSheet, want: WantSheet, sms: MessageSheet, profile: PlanSheet, daily: DailySheet, restore: RestoreSheet, consent: ConsentSheet };

export default function Sheets({ sheet, ...rest }) {
  if (!sheet) return null;
  const Component = sheets[sheet.kind];
  return <Component key={sheet.kind} {...sheet} {...rest} />;
}
