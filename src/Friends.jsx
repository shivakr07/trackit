import React, { useState } from 'react';
import { Linking, Share, View } from 'react-native';
import { setSetting } from './actions.js';
import { money } from './domain.js';
import { askLater, friendBalances, friendKey, knownFriends, markPaid, nextReminder, noteReminder, parseNames, reminderText } from './friends.js';
import { withGroup } from './group.js';
import { useTheme } from './theme.js';
import { Button, Card, Chip, Field, IconButton, Row, Section, Sheet, Txt, styles } from './ui.jsx';

const dayText = date => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export function FriendsQuestion({ commit }) {
  const theme = useTheme();
  const answer = value => () => commit(current => setSetting(current, 'friendReminders', value));
  return (
    <Card style={{ gap: 10 }}>
      <Txt size="strong">Remember who owes you?</Txt>
      <Txt size="small" color={theme.muted}>Trackit can note your friends' shares and write a gentle WhatsApp reminder. Nothing is sent unless you send it.</Txt>
      <View style={styles.inline}>
        <Button style={styles.grow} onPress={answer('on')}>Turn on</Button>
        <Button kind="secondary" style={styles.grow} onPress={answer('off')}>No thanks</Button>
      </View>
    </Card>
  );
}

function owedText(total, group) {
  try {
    const friends = withGroup({ type: 'debit', amount: total }, group).group_friends;
    if (!friends) return '';
    return friends.length === 1 ? `${friends[0].name} owes you ${money(friends[0].amount)}.` : `Each owes you ${money(friends[0].amount)}.`;
  } catch { return ''; }
}

export function FriendsField({ data, all, commit, total, group, onChange }) {
  const choice = data.settings.friendReminders;
  if (!choice) return <FriendsQuestion commit={commit} />;
  if (choice !== 'on') return null;
  const names = parseNames(group.names);
  const chosen = names.map(friendKey);
  const toggle = name => onChange({ ...group, names: (chosen.includes(friendKey(name)) ? names.filter(item => friendKey(item) !== friendKey(name)) : [...names, name]).join(', ') });
  const known = knownFriends(all.transactions).slice(0, 6);
  return (
    <>
      <Field label="Who owes you? (optional)" value={group.names} onChangeText={value => onChange({ ...group, names: value })} placeholder="Asha, Ravi" hint={owedText(total, group)} />
      {known.length > 0 && <View style={styles.wrap}>{known.map(name => <Chip key={name} selected={chosen.includes(friendKey(name))} onPress={() => toggle(name)}>{name}</Chip>)}</View>}
    </>
  );
}

export function FriendsOwing({ app }) {
  const { data, all, open, run } = app;
  const choice = data.settings.friendReminders;
  if (!choice) return <View style={{ marginTop: 14 }}><FriendsQuestion commit={run} /></View>;
  const people = choice === 'on' ? friendBalances(all.transactions) : [];
  if (!people.length) return null;
  return (
    <Section title="To come back to you">
      {people.map((person, index) => {
        const reminded = data.settings.reminded?.[person.key];
        return <Row key={person.key} last={index === people.length - 1} title={person.name} detail={`${person.bills.length === 1 ? person.bills[0].title : `${person.bills.length} bills`}${reminded ? ` · Reminder ${dayText(reminded)}` : ''}`} trailing={money(person.owed)} onPress={() => open('friend', { person })} label={`${person.name} owes you ${money(person.owed)}`} />;
      })}
    </Section>
  );
}

export function FriendNudge({ app }) {
  const person = nextReminder(app.all);
  if (!person) return null;
  return (
    <Card style={[styles.inline, { marginBottom: 14, paddingRight: 4 }]}>
      <Txt size="strong" style={styles.grow}>{person.name}'s share is {money(person.owed)}</Txt>
      <Button kind="secondary" onPress={() => app.open('friend', { person })}>Remind</Button>
      <IconButton icon="close" label="Not now" onPress={() => app.run(current => askLater(current, person.key))} />
    </Card>
  );
}

export function FriendSheet({ person, commit, notify, onClose }) {
  const theme = useTheme();
  const [message, setMessage] = useState(() => reminderText(person));
  const [error, setError] = useState('');
  const send = async open => {
    try {
      await open();
      commit(current => noteReminder(current, person.key));
      onClose();
    } catch { setError('Couldn\'t open that app. Try sharing another way.'); }
  };
  const paid = () => {
    commit(current => markPaid(current, person.key));
    notify(`${person.name} is all settled.`, true);
    onClose();
  };
  return (
    <Sheet visible title={person.name} onClose={onClose} footer={<Button icon="logo-whatsapp" onPress={() => send(() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`))}>Open in WhatsApp</Button>}>
      <Txt size="title">{money(person.owed)}</Txt>
      <Txt color={theme.muted} style={{ marginBottom: 8 }}>to come back to you</Txt>
      {person.bills.map((bill, index) => <Row key={bill.id} last={index === person.bills.length - 1} title={bill.title} detail={dayText(bill.date)} trailing={money(bill.amount)} />)}
      <View style={{ marginTop: 12 }}><Field label="Message, change anything you like" multiline value={message} onChangeText={setMessage} hint="You choose the chat and press send." /></View>
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginBottom: 12 }}>{error}</Txt>}
      <View style={{ gap: 10 }}>
        <Button kind="secondary" icon="checkmark-outline" onPress={paid}>Already paid me</Button>
        <Button kind="plain" onPress={() => send(() => Share.share({ message }))}>Share another way</Button>
      </View>
    </Sheet>
  );
}
