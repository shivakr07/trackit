import React, { useState } from 'react';
import { View } from 'react-native';
import { learnedCategory } from './categories.js';
import { allCategories, categoriesFor, money } from './domain.js';
import { resolveTwin } from './queue.js';
import { discardOne, equalShares, queueTotals, quickSettle, settleOne, shareAmounts, splitQueue, suggestedTotals } from './settle.js';
import { useTheme } from './theme.js';
import { Button, CategoryIcon, Chip, Field, Row, Segmented, Sheet, Txt, radius, styles } from './ui.jsx';
import CategoryPicker from './CategoryPicker.jsx';

const countText = count => count === 1 ? '1 payment' : `${count} payments`;
const timeText = date => new Date(date).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Twin({ item, onAnswer }) {
  const theme = useTheme();
  const { twin } = item;
  return (
    <>
      <Txt size="display">{money(item.amount)}</Txt>
      <Txt color={theme.muted} style={{ marginBottom: 8 }}>Two records look alike.</Txt>
      <Row title={twin.name} detail={`${twin.source}, ${timeText(twin.date)}`} />
      <Row last title={item.merchant || (item.type === 'credit' ? 'Money received' : 'Payment')} detail={`${item.source}, ${timeText(item.date)}`} />
      <View style={{ gap: 10, marginTop: 16 }}>
        <Button onPress={() => onAnswer(true)}>One payment, count once</Button>
        <Button kind="secondary" onPress={() => onAnswer(false)}>Two payments, count both</Button>
      </View>
    </>
  );
}

function Start({ data, onQuick, onChoose, onOneByOne }) {
  const theme = useTheme();
  const { queue } = data;
  const { spent, received } = queueTotals(queue);
  const suggestions = suggestedTotals(data);
  return (
    <>
      <Txt size="display" adjustsFontSizeToFit numberOfLines={1}>{money(spent)}</Txt>
      <Txt color={theme.muted} style={{ marginBottom: 18 }}>spent{received > 0 ? `, plus ${money(received)} received` : ''}</Txt>
      <View style={{ borderWidth: 1, borderColor: theme.line, borderRadius: radius, padding: 16, gap: 10, marginBottom: 16 }}>
        <Txt size="heading">Quick settle</Txt>
        <Txt color={theme.muted}>Sorts by your past choices and shop names. You can change it later.</Txt>
        {suggestions.map(({ category, amount }) => (
          <View key={category.id} style={[styles.inline, { justifyContent: 'space-between' }]}>
            <View style={[styles.inline, styles.grow]}><CategoryIcon icon={category.icon} size={32} /><Txt>{category.name}</Txt></View>
            <Txt size="strong">{money(amount)}</Txt>
          </View>
        ))}
        <Button onPress={onQuick}>{`Quick settle ${countText(queue.length)}`}</Button>
      </View>
      <View style={{ gap: 10 }}>
        {spent > 0 && <Button kind="secondary" onPress={onChoose}>Split by category</Button>}
        <Button kind="secondary" onPress={onOneByOne}>Sort one by one</Button>
      </View>
    </>
  );
}

function Split({ data, onSave }) {
  const theme = useTheme();
  const categories = categoriesFor(data, 'debit').filter(category => category.id !== 'cat-13');
  const { spent, received } = queueTotals(data.queue);
  const [selected, setSelected] = useState([]);
  const [mode, setMode] = useState('equal');
  const [percent, setPercent] = useState({});
  const [error, setError] = useState('');
  const toggle = id => { setError(''); setSelected(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id]); };
  const shares = mode === 'equal' ? equalShares(selected) : selected.map(categoryId => ({ categoryId, percent: percent[categoryId] }));
  const total = selected.reduce((sum, id) => sum + (Number(percent[id]) || 0), 0);
  const equalAmounts = selected.length ? shareAmounts(spent, equalShares(selected)) : [];
  const save = () => { try { onSave(shares); } catch (failure) { setError(failure.message); } };
  return (
    <>
      <Txt color={theme.muted} style={{ marginBottom: 14 }}>Divide {money(spent)} between the categories you pick.{received > 0 ? ` The ${money(received)} you received is saved separately.` : ''}</Txt>
      <View style={[styles.wrap, { marginBottom: 18 }]}>
        {categories.map(category => <Chip key={category.id} selected={selected.includes(category.id)} icon={category.icon} onPress={() => toggle(category.id)}>{category.name}</Chip>)}
      </View>
      {selected.length > 0 && (
        <>
          <Segmented label="How to split" options={[['equal', 'Equally'], ['percent', 'By percent']]} value={mode} onChange={value => { setError(''); setMode(value); }} />
          <View style={{ marginTop: 14 }}>
            {selected.map((id, index) => {
              const category = categories.find(item => item.id === id);
              if (mode === 'equal') return <Row key={id} last={index === selected.length - 1} title={category.name} trailing={money(equalAmounts[index].amount)} />;
              return <Field key={id} label={`${category.name} (%)`} numeric value={percent[id]} onChangeText={value => setPercent(previous => ({ ...previous, [id]: value }))} hint={money(spent * (Number(percent[id]) || 0) / 100)} />;
            })}
          </View>
          {mode === 'percent' && <Txt color={Math.abs(total - 100) < 0.001 ? theme.green : theme.red} style={{ marginBottom: 12 }}>Total: {total}% of 100%</Txt>}
        </>
      )}
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginBottom: 12 }}>{error}</Txt>}
      <Button disabled={!selected.length} onPress={save}>Save split</Button>
    </>
  );
}

function OneByOne({ data, all, commit, item, left, onSave, onDiscard }) {
  const theme = useTheme();
  const learned = learnedCategory(data, item.merchant, item.type);
  const [adding, setAdding] = useState(false);
  const [categoryId, setCategoryId] = useState(item.categoryId);
  const [group, setGroup] = useState(null);
  const [forId, setForId] = useState(item.forId || null);
  return (
    <>
      <Txt size="small" color={theme.muted}>{left === 1 ? 'Last one' : `${left} left`}</Txt>
      <Txt size="display" color={item.type === 'credit' ? theme.green : theme.ink}>{item.type === 'credit' ? '+' : '-'}{money(item.amount)}</Txt>
      <Txt size="strong">{item.merchant || (item.type === 'credit' ? 'Money received' : 'Payment')}</Txt>
      <Txt color={theme.muted} style={{ marginBottom: 16 }}>{item.source}, {timeText(item.date)}</Txt>
      <CategoryPicker data={data} all={all} commit={commit} type={item.type} date={item.date} onAdding={setAdding} hint={learned && learned.id === categoryId ? 'Suggested from last time' : ''} value={categoryId} onChange={setCategoryId} total={item.amount} group={group} onGroupChange={setGroup} forId={forId} onForChange={setForId} />
      {!adding && (
        <View style={{ gap: 10 }}>
          <Button onPress={() => onSave(categoryId, group, forId)}>{left === 1 ? 'Save' : 'Save and next'}</Button>
          <Button kind="plain" onPress={onDiscard}>Don't track this one</Button>
        </View>
      )}
    </>
  );
}

const titles = { twin: 'One payment or two?', start: 'Payments to sort', split: 'Split the total', single: 'Sort one by one' };

export default function ReviewSheet({ data, all, commit, notify, history, undo, onClose }) {
  const theme = useTheme();
  const [chosen, setStep] = useState('start');
  const [error, setError] = useState('');
  const [last, setLast] = useState(null);
  const { queue } = data;
  const doubt = queue.find(item => item.twin);
  const step = doubt ? 'twin' : chosen;
  const apply = (operation, message) => {
    commit(operation);
    setLast(history.current);
    if (message) { notify(message, true); onClose(); }
  };
  const guarded = (operation, message) => { try { setError(''); apply(operation, message); } catch (failure) { setError(failure.message); } };
  const lastOne = message => queue.length === 1 ? message : '';
  if (!queue.length) return null;
  const home = step === 'start' || step === 'twin';
  const footer = (
    <View style={styles.inline}>
      {last && last === history.current && <Button kind="plain" icon="arrow-undo-outline" style={styles.grow} onPress={() => { setLast(null); undo(); }}>Undo last</Button>}
      <Button kind="plain" style={styles.grow} onPress={home ? onClose : () => { setError(''); setStep('start'); }}>{home ? 'Later' : 'Back'}</Button>
    </View>
  );
  return (
    <Sheet visible title={titles[step]} onClose={onClose} footer={footer}>
      {step === 'twin' && <Twin item={doubt} onAnswer={same => guarded(current => resolveTwin(current, doubt.id, same), same ? lastOne('Counted once.') : '')} />}
      {step === 'start' && <Start data={data} onQuick={() => guarded(quickSettle, `${countText(queue.length)} sorted.`)} onChoose={() => setStep('split')} onOneByOne={() => setStep('single')} />}
      {step === 'split' && <Split data={data} onSave={shares => apply(current => splitQueue(current, shares), `${countText(queue.length)} sorted.`)} />}
      {step === 'single' && <OneByOne key={queue[0].id} data={data} all={all} commit={commit} item={queue[0]} left={queue.length} onSave={(categoryId, group, forId) => guarded(current => settleOne(current, queue[0].id, categoryId, group, forId), lastOne('All payments sorted.'))} onDiscard={() => guarded(current => discardOne(current, queue[0].id), lastOne('All payments sorted.'))} />}
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red}>{error}</Txt>}
    </Sheet>
  );
}
