import React, { useEffect, useState } from 'react';
import { AppState, Platform, Share, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import { familyKinds, familyNeedsCheck, familyText, nomineeText, removeFamilyItem, saveFamilyItem } from '../family.js';
import { setSetting } from '../actions.js';
import { useTheme } from '../theme.js';
import { Button, Card, Chip, Empty, Field, Row, Segmented, Sheet, Txt, styles } from '../ui.jsx';

const iconOf = kind => familyKinds.find(([key]) => key === kind)?.[2] || 'document-outline';

// Uses the phone's own fingerprint, face or PIN.
async function unlock() {
  if (Platform.OS === 'web' || await LocalAuthentication.getEnrolledLevelAsync() === LocalAuthentication.SecurityLevel.NONE) return true;
  return (await LocalAuthentication.authenticateAsync({ promptMessage: 'Open your family list' })).success;
}

export default function Family({ app }) {
  const theme = useTheme();
  const { data, open, run } = app;
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState('');
  const attempt = async () => {
    try { setError(''); setUnlocked(await unlock()); } catch { setError('Couldn\'t check your phone lock. Please try again.'); }
  };
  useEffect(() => {
    attempt();
    const subscription = AppState.addEventListener('change', state => { if (state === 'background') setUnlocked(false); });
    return () => subscription.remove();
  }, []);
  if (!unlocked) {
    return (
      <Card style={{ gap: 12 }}>
        <Empty icon="lock-closed-outline" text="Your family list is locked" />
        {error !== '' && <Txt accessibilityRole="alert" color={theme.red}>{error}</Txt>}
        <Button onPress={attempt}>Unlock</Button>
      </Card>
    );
  }
  const items = data.family || [];
  const missing = items.filter(item => item.nominee !== 'yes').length;
  return (
    <View style={{ gap: 14 }}>
      <Txt color={theme.muted}>If something happens to you, this helps your family find your money. It stays on this phone until you share it.</Txt>
      {familyNeedsCheck(data) && (
        <Card style={{ gap: 10 }}>
          <Txt size="strong">It's been a year. Is this still correct?</Txt>
          <Button kind="secondary" onPress={() => run(current => setSetting(current, 'familyCheckedAt', Date.now()))}>Yes, all correct</Button>
        </Card>
      )}
      {items.length > 0 && (
        <View>
          {missing > 0 && <Txt color={theme.red} style={{ marginBottom: 4 }}>{missing === 1 ? '1 needs a nominee check' : `${missing} need a nominee check`}</Txt>}
          {items.map((item, index) => <Row key={item.id} last={index === items.length - 1} leading={<Ionicons name={iconOf(item.kind)} size={21} color={theme.ink} />} title={`${item.name}${item.last4 ? ` ··${item.last4}` : ''}`} detail={nomineeText[item.nominee]} onPress={() => open('familyitem', { item })} label={`Edit ${item.name}`} />)}
        </View>
      )}
      <Button kind={items.length ? 'secondary' : 'primary'} icon="add" onPress={() => open('familyitem')}>Add an account or policy</Button>
      {items.length > 0 && <Button icon="share-outline" onPress={() => open('familyshare')}>Share with family</Button>}
    </View>
  );
}

export function FamilyItemSheet({ item, commit, notify, onClose }) {
  const theme = useTheme();
  const [form, setForm] = useState(item || { kind: 'bank', name: '', last4: '', nominee: 'unsure', place: '' });
  const [error, setError] = useState('');
  const set = key => value => { setError(''); setForm(previous => ({ ...previous, [key]: value })); };
  const save = () => { try { commit(current => saveFamilyItem(current, form)); onClose(); } catch (failure) { setError(failure.message); } };
  const remove = () => { commit(current => removeFamilyItem(current, item.id)); notify(`${item.name} removed.`, true); onClose(); };
  return (
    <Sheet visible title={item ? 'Edit' : 'Add an account or policy'} onClose={onClose} footer={<Button onPress={save}>Save</Button>}>
      <View style={[styles.wrap, { marginBottom: 18 }]}>{familyKinds.map(([key, name, icon]) => <Chip key={key} icon={icon} selected={form.kind === key} onPress={() => set('kind')(key)}>{name}</Chip>)}</View>
      <Field label="Bank or company" value={form.name} onChangeText={set('name')} placeholder="SBI, LIC" />
      <Field label="Last 4 digits (optional)" value={form.last4} onChangeText={set('last4')} placeholder="1234" hint="Never save full numbers, PINs or passwords here." />
      <Txt size="small" color={theme.muted} style={{ marginBottom: 8 }}>Does it have a nominee?</Txt>
      <View style={{ marginBottom: 16 }}><Segmented label="Nominee" options={[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']]} value={form.nominee} onChange={set('nominee')} /></View>
      <Field label="Where are the papers? (optional)" value={form.place} onChangeText={set('place')} placeholder="Blue file in the cupboard" />
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginBottom: 12 }}>{error}</Txt>}
      {item && <Button kind="danger" icon="trash-outline" onPress={remove}>Remove</Button>}
    </Sheet>
  );
}

export function FamilyShareSheet({ data, onClose }) {
  const theme = useTheme();
  const [error, setError] = useState('');
  const text = familyText(data.family || []);
  const share = async () => { try { await Share.share({ message: text }); onClose(); } catch { setError('Couldn\'t open sharing on this device.'); } };
  return (
    <Sheet visible title="Share with family" onClose={onClose} footer={<Button icon="share-outline" onPress={share}>Choose who to send it to</Button>}>
      <Txt style={{ marginBottom: 12 }}>Send this only to someone you fully trust. You can't take it back.</Txt>
      <Card><Txt size="small" selectable>{text}</Txt></Card>
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginTop: 12 }}>{error}</Txt>}
    </Sheet>
  );
}
