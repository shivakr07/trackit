import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { buildPrompt } from './prompt.js';
import { useTheme } from './theme.js';
import { Button, Card, Chip, Field, Section, Segmented, Txt, styles } from './ui.jsx';

const prompts = [
  ['Review my month', 'Give me the three most useful insights about my spending this month, compared with earlier months where possible.'],
  ['Plan my days', 'Make a simple day-by-day spending plan for the rest of this month that protects my savings.'],
  ['Where can I save?', 'Show the easiest places to cut my spending and roughly how much each would save.'],
];
const sites = [['ChatGPT', 'https://chatgpt.com/'], ['Gemini', 'https://gemini.google.com/app']];

async function openOverTrackit(url, toolbarColor) {
  const options = { toolbarColor, showTitle: true, showInRecents: true };
  if (Platform.OS === 'android') {
    // Without a named browser, Android can open the ChatGPT or Gemini app instead.
    const { preferredBrowserPackage, servicePackages } = await WebBrowser.getCustomTabsSupportingBrowsersAsync();
    options.browserPackage = preferredBrowserPackage || servicePackages[0];
  }
  await WebBrowser.openBrowserAsync(url, options);
}

export default function AiInsights({ app }) {
  const theme = useTheme();
  const [choice, setChoice] = useState(0);
  const [question, setQuestion] = useState('');
  const [names, setNames] = useState('no');
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const custom = question.trim();
  const ask = async (name, url) => {
    setError('');
    setCopied('');
    try {
      await Clipboard.setStringAsync(buildPrompt(app.data, custom || prompts[choice][1], names === 'yes'));
      setCopied(name);
      await openOverTrackit(url, theme.card);
    } catch {
      setError(`Couldn't open ${name}. Check that Chrome or another browser is installed.`);
    }
  };
  return (
    <Section title="Plan with AI">
      <Card style={{ gap: 14 }}>
        <Txt color={theme.muted}>Use your own ChatGPT or Gemini account. A free account works.</Txt>
        <View style={styles.wrap}>
          {prompts.map(([title], index) => <Chip key={title} selected={!custom && choice === index} onPress={() => { setChoice(index); setQuestion(''); }}>{title}</Chip>)}
        </View>
        <Field label="Or ask your own question" value={question} onChangeText={setQuestion} placeholder="Can I afford a weekend trip?" />
        <Segmented label="Share names" options={[['no', 'Hide names'], ['yes', 'Share names']]} value={names} onChange={setNames} />
        <Txt size="small" color={theme.muted}>The summary has your salary, plan, goals, spending totals and up to 60 recent transactions. Your own name and bank messages are never included. Nothing is sent until you paste it.</Txt>
        <View style={{ backgroundColor: theme.field, borderRadius: 20, padding: 16, gap: 6 }}>
          <Txt size="strong">How it works</Txt>
          <Txt>1. Tap Ask ChatGPT or Ask Gemini. Your summary is copied.</Txt>
          <Txt>2. Sign in with your Google account if asked.</Txt>
          <Txt>3. Press and hold the message box, tap Paste, then send.</Txt>
        </View>
        {sites.map(([name, url], index) => <Button key={name} kind={index ? 'secondary' : 'primary'} icon="sparkles-outline" onPress={() => ask(name, url)}>{`Ask ${name}`}</Button>)}
        {copied !== '' && error === '' && <Txt accessibilityLiveRegion="polite" color={theme.green}>Summary copied. Paste it into {copied}.</Txt>}
        {error !== '' && <Txt accessibilityRole="alert" color={theme.red}>{error}</Txt>}
      </Card>
    </Section>
  );
}
