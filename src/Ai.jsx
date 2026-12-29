import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { askAi, cleanBaseUrl, listModels, pickModel, providers } from './ai.js';
import { useTheme } from './theme.js';
import { Button, Card, Chip, Field, Section, Segmented, Sheet, Txt, styles } from './ui.jsx';

export function AiSheet({ ai, setAi, onClose }) {
  const theme = useTheme();
  const [provider, setProvider] = useState(ai?.provider || 'gemini');
  const [key, setKey] = useState('');
  const [address, setAddress] = useState(ai?.provider === 'custom' ? ai.baseUrl : '');
  const [models, setModels] = useState([]);
  const [model, setModel] = useState('');
  const [names, setNames] = useState(ai?.shareNames ? 'yes' : 'no');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const details = providers[provider];
  const reset = () => { setModels([]); setModel(''); setError(''); };
  const attempt = async operation => {
    setBusy(true); setError('');
    try { await operation(); } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  };
  const connection = () => ({ provider, key: key.trim(), baseUrl: provider === 'custom' ? cleanBaseUrl(address) : details.baseUrl });
  const check = () => attempt(async () => {
    const found = await listModels(connection());
    setModels(found);
    setModel(pickModel(provider, found));
  });
  const save = () => attempt(async () => { await setAi({ ...connection(), model, shareNames: names === 'yes' }); onClose(); });
  const footer = models.length
    ? <Button disabled={busy || !model} onPress={save}>Allow and connect</Button>
    : <Button disabled={busy || !key.trim()} onPress={check}>{busy ? 'Checking...' : 'Check key'}</Button>;
  return (
    <Sheet visible title="Connect AI" onClose={onClose} footer={footer}>
      <View style={[styles.wrap, { marginBottom: 12 }]}>
        {Object.entries(providers).map(([id, item]) => <Chip key={id} selected={provider === id} onPress={() => { setProvider(id); setKey(''); reset(); }}>{item.name}</Chip>)}
      </View>
      <Txt color={theme.muted} style={{ marginBottom: 14 }}>{details.note}</Txt>
      {provider === 'custom' && <Field label="API address" value={address} onChangeText={value => { setAddress(value); reset(); }} placeholder="https://" />}
      <Field label="API key" secure value={key} onChangeText={value => { setKey(value); reset(); }} hint="Kept in this phone's encrypted storage and never added to backups." />
      {details.keyUrl !== '' && models.length === 0 && <Button kind="secondary" icon="open-outline" onPress={() => Linking.openURL(details.keyUrl)}>{`Get a ${details.name} key`}</Button>}
      {models.length > 0 && (
        <>
          <Txt size="small" color={theme.muted} style={{ marginBottom: 8 }}>Model</Txt>
          <View style={[styles.wrap, { marginBottom: 18 }]}>{models.map(item => <Chip key={item} selected={model === item} onPress={() => setModel(item)}>{item}</Chip>)}</View>
          <Txt size="small" color={theme.muted} style={{ marginBottom: 8 }}>Share shop and people names?</Txt>
          <Segmented label="Share names" options={[['no', 'Hide names'], ['yes', 'Share names']]} value={names} onChange={setNames} />
          <Txt color={theme.muted} style={{ marginVertical: 14 }}>When you ask something, Trackit sends {details.name === 'Other' ? 'this service' : details.name} your salary, plan, goals, spending totals and up to 60 recent transactions. Bank messages and your name are never sent.</Txt>
        </>
      )}
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginVertical: 10 }}>{error}</Txt>}
    </Sheet>
  );
}

const prompts = [['Review my month', 'Give me the three most useful insights about my spending this month, compared with earlier months where possible.'], ['Plan my days', 'Make a simple day-by-day spending plan for the rest of this month that protects my savings.'], ['Where can I save?', 'Show the easiest places to cut spending and roughly how much each would save.']];

export function AiInsights({ app }) {
  const theme = useTheme();
  const { ai, setAi, data, open } = app;
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ask = async (title, text) => {
    setBusy(true); setError(''); setAnswer(null);
    try { setAnswer({ title, text: await askAi(ai, data, text) }); setQuestion(''); } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  };
  if (!ai) {
    return (
      <Section title="AI insights">
        <Card style={{ gap: 14 }}>
          <Txt color={theme.muted}>Get tips and a spending plan based on your own data. You choose the AI and what it can see.</Txt>
          <Button icon="sparkles-outline" onPress={() => open('ai')}>Connect AI</Button>
        </Card>
      </Section>
    );
  }
  return (
    <Section title={`AI insights by ${providers[ai.provider].name}`}>
      <Card style={{ gap: 14 }}>
        <View style={styles.wrap}>{prompts.map(([title, text]) => <Button key={title} kind="secondary" disabled={busy} onPress={() => ask(title, text)}>{title}</Button>)}</View>
        <View>
          <Field label="Ask about your money" value={question} onChangeText={setQuestion} placeholder="Can I afford a weekend trip?" />
          <Button disabled={busy || !question.trim()} onPress={() => ask(question.trim(), question.trim())}>{busy ? 'Thinking...' : 'Ask'}</Button>
        </View>
        {error !== '' && <Txt accessibilityRole="alert" color={theme.red}>{error}</Txt>}
        {answer && (
          <View accessibilityLiveRegion="polite" style={{ backgroundColor: theme.field, borderRadius: 20, padding: 16, gap: 8 }}>
            <Txt size="strong">{answer.title}</Txt>
            <Txt selectable>{answer.text}</Txt>
            <Txt size="small" color={theme.muted}>AI can make mistakes. Check important numbers.</Txt>
          </View>
        )}
        <View style={styles.wrap}>
          <Button kind="plain" onPress={() => open('ai')}>Change AI</Button>
          <Button kind="plain" onPress={() => { setAnswer(null); setAi(null).catch(failure => setError(failure.message)); }}>Disconnect</Button>
        </View>
      </Card>
    </Section>
  );
}
