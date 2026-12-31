import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from './theme.js';
import { topics } from './topics.js';
import { Button, Card, Sheet, Txt, styles } from './ui.jsx';

export function TopicList({ go, open }) {
  const theme = useTheme();
  return (
    <View style={{ gap: 14 }}>
      {topics.map(topic => (
        <Card key={topic.key} style={{ gap: 6 }}>
          <View style={styles.inline}><Ionicons name={topic.icon} size={21} color={theme.ink} /><Txt size="heading">{topic.problem}</Txt></View>
          <Txt color={theme.muted}>{topic.solution}</Txt>
          <View style={[styles.inline, { marginTop: 8 }]}>
            <Button style={styles.grow} onPress={() => topic.screen ? go(topic.screen) : open(topic.sheet)}>{topic.action}</Button>
            <Button kind="plain" style={{ paddingHorizontal: 8 }} onPress={() => open('learn', { topic })}>Why it matters</Button>
          </View>
        </Card>
      ))}
    </View>
  );
}

export function ExploreSheet({ go, open, onClose }) {
  const theme = useTheme();
  const leave = screen => { go(screen); onClose(); };
  return (
    <Sheet visible title="Your plan is ready" onClose={onClose} footer={<Button kind="plain" onPress={onClose}>Not now</Button>}>
      <Card style={{ gap: 6, marginBottom: 20 }}>
        <Txt size="heading">Do you pay any EMIs?</Txt>
        <Txt color={theme.muted}>Add them once, and that money won't show as free to spend.</Txt>
        <Button style={{ marginTop: 8 }} onPress={() => open('loan')}>Add an EMI</Button>
      </Card>
      <Txt size="strong" style={{ marginBottom: 10 }}>What else can Trackit help with?</Txt>
      <TopicList go={leave} open={open} />
    </Sheet>
  );
}

export function LearnSheet({ topic, go, open, onClose }) {
  const theme = useTheme();
  const [error, setError] = useState('');
  const act = () => { if (topic.screen) { go(topic.screen); onClose(); } else open(topic.sheet); };
  return (
    <Sheet visible title={topic.problem} onClose={onClose} footer={<Button onPress={act}>{topic.action}</Button>}>
      <Txt size="display" color={theme.top[0]} adjustsFontSizeToFit numberOfLines={1}>{topic.number}</Txt>
      <Txt style={{ marginBottom: 18 }}>{topic.fact}</Txt>
      <Txt size="strong" style={{ marginBottom: 6 }}>How Trackit helps</Txt>
      {topic.how.map(text => (
        <View key={text} style={[styles.inline, { alignItems: 'flex-start', marginBottom: 6 }]}><Ionicons name="checkmark" size={18} color={theme.green} style={{ marginTop: 2 }} /><Txt style={styles.grow}>{text}</Txt></View>
      ))}
      <Txt size="strong" style={{ marginTop: 12, marginBottom: 4 }}>Good to know</Txt>
      <Txt color={theme.muted}>{topic.limit}</Txt>
      <View style={{ marginTop: 10 }}>
        {[topic.source, topic.also].filter(Boolean).map(([source, url]) => <Button key={url} kind="plain" icon="open-outline" onPress={() => Linking.openURL(url).catch(() => setError(`Couldn't open ${url}`))}>{source}</Button>)}
      </View>
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red}>{error}</Txt>}
    </Sheet>
  );
}
