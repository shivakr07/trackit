import React, { useState } from 'react';
import { Platform, Share, View } from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';
import { buildPrompt } from './prompt.js';
import { useTheme } from './theme.js';
import { Button, Card, Chip, Field, Section, Segmented, Txt, styles } from './ui.jsx';

const prompts = [
  ['Review my month', 'Give me the three most useful insights about my spending this month, compared with earlier months where possible.'],
  ['Plan my days', 'Make a simple day-by-day spending plan for the rest of this month that protects my savings.'],
  ['Where can I save?', 'Show the easiest places to cut my spending and roughly how much each would save.'],
];
const apps = [['ChatGPT', 'com.openai.chatgpt'], ['Gemini', 'com.google.android.apps.bard']];
const newTask = 0x10000000;

async function sendTo(packageName, text) {
  if (packageName && Platform.OS === 'android') {
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.SEND', { type: 'text/plain', packageName, flags: newTask, extra: { 'android.intent.extra.TEXT': text } });
      return;
    } catch {
      // The app isn't installed or doesn't accept text, so the share menu below lets the user choose.
    }
  }
  await Share.share({ message: text });
}

export default function AiInsights({ app }) {
  const theme = useTheme();
  const [choice, setChoice] = useState(0);
  const [question, setQuestion] = useState('');
  const [names, setNames] = useState('no');
  const [error, setError] = useState('');
  const custom = question.trim();
  const send = async packageName => {
    setError('');
    try {
      await sendTo(packageName, buildPrompt(app.data, custom || prompts[choice][1], names === 'yes'));
    } catch (failure) {
      if (failure.name !== 'AbortError') setError('Couldn\'t open sharing on this device.');
    }
  };
  return (
    <Section title="Ask your AI">
      <Card style={{ gap: 14 }}>
        <Txt color={theme.muted}>Opens your own AI app with your Trackit summary ready to send. Sign in there with Google as usual. No API key needed.</Txt>
        <View style={styles.wrap}>
          {prompts.map(([title], index) => <Chip key={title} selected={!custom && choice === index} onPress={() => { setChoice(index); setQuestion(''); }}>{title}</Chip>)}
        </View>
        <Field label="Or ask your own question" value={question} onChangeText={setQuestion} placeholder="Can I afford a weekend trip?" />
        <Segmented label="Share names" options={[['no', 'Hide names'], ['yes', 'Share names']]} value={names} onChange={setNames} />
        <Txt size="small" color={theme.muted}>Shares your salary, plan, goals, spending totals and up to 60 recent transactions. Your own name and bank messages are never included.</Txt>
        {apps.map(([name, packageName], index) => <Button key={name} kind={index ? 'secondary' : 'primary'} icon="open-outline" onPress={() => send(packageName)}>{`Ask ${name}`}</Button>)}
        <Button kind="plain" icon="share-social-outline" onPress={() => send(null)}>Another AI app</Button>
        {error !== '' && <Txt accessibilityRole="alert" color={theme.red}>{error}</Txt>}
      </Card>
    </Section>
  );
}
