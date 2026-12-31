import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { buildPrompt } from './prompt.js';
import { useTheme } from './theme.js';
import { Button, Card, Chip, Field, Section, Segmented, Txt, styles } from './ui.jsx';

const prompts = [
  ['Review my spending', 'Give me the three most useful insights about my spending in the selected period, compared with earlier months where possible.'],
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

export function AskButtons({ getPrompt }) {
  const theme = useTheme();
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const ask = async (name, url) => {
    setError('');
    setCopied('');
    try {
      await Clipboard.setStringAsync(getPrompt());
      setCopied(name);
      await openOverTrackit(url, theme.card);
    } catch {
      setError(`Couldn't open ${name}. Check that Chrome or another browser is installed.`);
    }
  };
  return (
    <>
      {sites.map(([name, url], index) => <Button key={name} kind={index ? 'secondary' : 'primary'} icon="sparkles-outline" onPress={() => ask(name, url)}>{`Ask ${name}`}</Button>)}
      {copied !== '' && error === '' && <Txt accessibilityLiveRegion="polite" color={theme.green}>Summary copied. Paste it into {copied}.</Txt>}
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red}>{error}</Txt>}
    </>
  );
}

export default function AiInsights({ app, range }) {
  const theme = useTheme();
  const [choice, setChoice] = useState(0);
  const [question, setQuestion] = useState('');
  const [names, setNames] = useState('no');
  const custom = question.trim();
  return (
    <Section title="Plan with AI">
      <Card style={{ gap: 14 }}>
        <Txt color={theme.muted}>Copies your summary and opens the chat. Just paste and send.</Txt>
        <View style={styles.wrap}>
          {prompts.map(([title], index) => <Chip key={title} selected={!custom && choice === index} onPress={() => { setChoice(index); setQuestion(''); }}>{title}</Chip>)}
        </View>
        <Field label="Or ask your own question" value={question} onChangeText={setQuestion} placeholder="Can I afford a weekend trip?" />
        <Segmented label="Share names" options={[['no', 'Hide names'], ['yes', 'Share names']]} value={names} onChange={setNames} />
        <Txt size="small" color={theme.muted}>Includes your salary, plan, EMIs, goals and recent payments.</Txt>
        <AskButtons getPrompt={() => buildPrompt(app.data, custom || prompts[choice][1], names === 'yes', new Date(), range)} />
      </Card>
    </Section>
  );
}
