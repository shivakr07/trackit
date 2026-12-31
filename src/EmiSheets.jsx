import React, { useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AskButtons } from './AskAi.jsx';
import { money } from './domain.js';
import { removeLoan, saveLoan } from './emi.js';
import { checkEmi, emiQuestion, questions, verdicts } from './emiCheck.js';
import { buildPrompt } from './prompt.js';
import { useTheme } from './theme.js';
import { dayInput, parseDay } from './tracking.js';
import { Button, Chip, Field, Row, Segmented, Sheet, Txt, styles } from './ui.jsx';

const monthText = time => new Date(time).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const nextMonth = () => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth() + 1, Math.min(now.getDate(), 28)); };

function CheckForm({ form, set }) {
  const theme = useTheme();
  return (
    <>
      <Field label="What do you want to buy?" value={form.name} onChangeText={set('name')} placeholder="Phone" />
      <Field label="Price if you pay today" numeric value={form.price} onChangeText={set('price')} placeholder="₹0" hint="After any discount for paying in full" />
      <Field label="Amount you pay now (optional)" numeric value={form.down} onChangeText={set('down')} placeholder="₹0" />
      <View style={{ marginBottom: 16 }}><Segmented label="What do you know?" options={[['emi', 'I know the EMI'], ['rate', 'I know the interest']]} value={form.mode} onChange={set('mode')} /></View>
      <View style={styles.inline}>
        <View style={styles.grow}>{form.mode === 'emi'
          ? <Field label="EMI each month" numeric value={form.emi} onChangeText={set('emi')} placeholder="₹0" />
          : <Field label="Interest a year (%)" numeric value={form.rate} onChangeText={set('rate')} placeholder="16" />}</View>
        <View style={styles.grow}><Field label="How many months" numeric value={form.months} onChangeText={set('months')} placeholder="12" /></View>
      </View>
      <Field label="Fees and GST (optional)" numeric value={form.fees} onChangeText={set('fees')} placeholder="₹0" hint="Ask the seller, even if it says no-cost" />
      {questions.map(([key, question]) => (
        <View key={key} style={[styles.inline, { justifyContent: 'space-between', marginBottom: 12 }]}>
          <Txt style={styles.grow}>{question}</Txt>
          {[['yes', 'Yes'], ['no', 'No']].map(([value, text]) => <Chip key={value} label={`${question} ${text}`} selected={form[key] === value} onPress={() => set(key)(value)}>{text}</Chip>)}
        </View>
      ))}
      <Txt size="small" color={theme.muted}>These answers aren't saved.</Txt>
    </>
  );
}

function Change({ title, before, after, bad }) {
  const theme = useTheme();
  return <Row title={title} trailing={<View style={styles.inline}><Txt color={theme.muted}>{before}</Txt><Ionicons name="arrow-forward" size={16} color={theme.muted} /><Txt size="strong" color={bad ? theme.red : theme.ink}>{after}</Txt></View>} />;
}

function Result({ result, data, open }) {
  const theme = useTheme();
  const { verdict, checks, share, daily, extra, rate, emi, months, price } = result;
  const [title, detail] = verdict ? verdicts[verdict] : ['Add your salary first', 'Trackit needs it to show how this EMI changes your month.'];
  const color = { good: theme.green, wait: theme.red }[verdict] || theme.ink;
  const options = verdict ? [
    result.canSave && [`Save first, buy in ${result.saveMonths} ${result.saveMonths === 1 ? 'month' : 'months'}`, extra ? `Save ${money(emi)} a month and skip the extra ${money(extra)}` : `Save ${money(emi)} a month and owe nothing`, () => open('goal', { initial: { name: result.name === 'this' ? '' : result.name, amount: String(result.principal), monthly: String(emi) } })],
    result.payMore && [`Pay ${money(result.payMore.now)} now`, `The EMI drops to about ${money(result.payMore.emi)}, if the seller agrees`],
    result.waitFor && [`Wait until ${monthText(result.waitFor.ends)}`, `Your ${result.waitFor.name} EMI ends then`],
    result.emergency && ['Build a safety net first', `3 months of bills is ${money(result.emergency)}`, () => open('goal', { initial: { name: 'Emergency fund', amount: String(result.emergency), monthly: '' } })],
  ].filter(Boolean) : [];
  return (
    <>
      <Txt size="title" color={color}>{title}</Txt>
      <Txt color={theme.muted} style={{ marginBottom: 10 }}>{detail}</Txt>
      {!verdict && <Button style={{ marginBottom: 10 }} onPress={() => open('profile')}>Add my salary</Button>}
      {verdict && <Change title="Free to spend a day" before={money(daily.before)} after={money(daily.after)} bad={daily.after < daily.before * 2 / 3} />}
      {verdict && <Change title="EMIs from your salary" before={`${share.before}%`} after={`${share.after}%`} bad={share.after > 40} />}
      <Row title="Extra you pay" detail={rate ? `Like ${rate}% interest a year` : ''} trailing={<Txt size="strong" color={extra ? theme.red : theme.green}>{money(extra)}</Txt>} />
      <Row last title="Total cost" detail={`${money(emi)} for ${months} months`} trailing={money(price + extra)} />
      {checks && (
        <View style={{ marginTop: 16, gap: 8 }}>
          <Txt size="strong">The 6 checks</Txt>
          {checks.map(({ pass, text }) => (
            <View key={text} accessible accessibilityLabel={`${pass ? 'Passed' : 'Not passed'}: ${text}`} style={[styles.inline, { alignItems: 'flex-start' }]}>
              <Ionicons name={pass ? 'checkmark-circle' : 'close-circle'} size={20} color={pass ? theme.green : theme.red} /><Txt style={styles.grow}>{text}</Txt>
            </View>
          ))}
        </View>
      )}
      {options.length > 0 && (
        <View style={{ marginTop: 20 }}>
          <Txt size="strong">What you could do instead</Txt>
          {options.map(([name, text, action], index) => <Row key={name} last={index === options.length - 1} title={name} detail={text} trailing={action && <Ionicons name="chevron-forward" size={20} color={theme.faint} />} onPress={action} label={name} />)}
        </View>
      )}
      <View style={{ marginTop: 20, gap: 10 }}>
        <Txt size="strong">Want a second opinion?</Txt>
        <Txt size="small" color={theme.muted}>Copies these numbers, your plan and recent payments, without names. Paste them in the chat.</Txt>
        <AskButtons getPrompt={() => buildPrompt(data, emiQuestion(result), false)} />
      </View>
      <Button kind="secondary" style={{ marginTop: 20 }} onPress={() => open('loan', { draft: { name: result.name === 'this' ? '' : result.name, amount: String(emi), months: String(months), day: dayInput(nextMonth()) } })}>I bought it, track this EMI</Button>
      <Txt size="small" color={theme.muted} style={{ marginTop: 12 }}>These are simple checks, not financial advice.</Txt>
    </>
  );
}

export function EmiCheckSheet({ data, open, onClose }) {
  const theme = useTheme();
  const [form, setForm] = useState({ name: '', price: '', down: '', mode: 'emi', emi: '', rate: '', months: '', fees: '', need: '', lasts: '', backup: '' });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const set = key => value => { setError(''); setForm(previous => ({ ...previous, [key]: value })); };
  const check = () => {
    try {
      const next = checkEmi(data, form);
      if (questions.some(([key]) => !form[key])) throw new Error('Answer the three questions with Yes or No.');
      setResult(next);
    } catch (failure) { setError(failure.message); }
  };
  return (
    <Sheet key={result ? 'result' : 'form'} visible title={result ? (form.name.trim() || 'Your EMI check') : 'Should you buy it on EMI?'} onClose={onClose} footer={result ? <Button kind="plain" onPress={() => setResult(null)}>Change the numbers</Button> : <Button onPress={check}>Check it</Button>}>
      {result ? <Result result={result} data={data} open={open} /> : <CheckForm form={form} set={set} />}
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginTop: 8 }}>{error}</Txt>}
    </Sheet>
  );
}

export function LoanSheet({ loan, draft, commit, notify, onClose }) {
  const theme = useTheme();
  const [form, setForm] = useState(() => loan
    ? { name: loan.name, amount: String(loan.amount), months: String(loan.left), day: dayInput(loan.next), inBills: loan.inBills ? 'yes' : 'no' }
    : { name: '', amount: '', months: '', day: '', inBills: 'no', ...draft });
  const [error, setError] = useState('');
  const set = key => value => { setError(''); setForm(previous => ({ ...previous, [key]: value })); };
  const save = () => {
    try {
      const inBills = form.inBills === 'yes';
      const firstDue = parseDay(form.day);
      commit(current => saveLoan(current, { ...form, id: loan?.id, inBills, firstDue }));
      notify(inBills ? 'EMI saved.' : `EMI saved. It's kept out of your free money from ${new Date(firstDue).toLocaleDateString('en-IN', { month: 'long' })}.`, true);
      onClose();
    } catch (failure) { setError(failure.message); }
  };
  const remove = () => { commit(current => removeLoan(current, loan.id)); notify(`${loan.name} EMI removed.`, true); onClose(); };
  return (
    <Sheet visible title={loan ? loan.name : 'Add an EMI'} onClose={onClose} footer={<Button onPress={save}>Save</Button>}>
      <Field label="What is it for?" value={form.name} onChangeText={set('name')} placeholder="Phone, bike, home loan" />
      <Field label="EMI each month" numeric value={form.amount} onChangeText={set('amount')} placeholder="₹0" />
      <Field label="How many EMIs are left?" numeric value={form.months} onChangeText={set('months')} placeholder="8" />
      <Field label="Next due date" value={form.day} onChangeText={set('day')} placeholder="DD/MM/YYYY" />
      <Txt size="small" color={theme.muted} style={{ marginBottom: 8 }}>Did you already count it in the bills in your plan?</Txt>
      <View style={{ marginBottom: 16 }}><Segmented label="Already in your bills" options={[['no', 'No'], ['yes', 'Yes']]} value={form.inBills} onChange={set('inBills')} /></View>
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginBottom: 12 }}>{error}</Txt>}
      {loan && <Button kind="danger" icon="trash-outline" onPress={remove}>Finished or remove</Button>}
    </Sheet>
  );
}
