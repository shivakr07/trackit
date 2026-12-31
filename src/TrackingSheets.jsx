import React, { useState } from 'react';
import { View } from 'react-native';
import { exportBackup } from './backup.js';
import { useTheme } from './theme.js';
import { dayText, erase, parseDay, setStart, startOptions } from './tracking.js';
import { Button, Field, Row, Segmented, Sheet, Txt } from './ui.jsx';
import { Ionicons } from '@expo/vector-icons';

export function StartSheet({ data, commit, notify, onClose }) {
  const theme = useTheme();
  const options = startOptions();
  const current = data.settings.startDate || null;
  const [choice, setChoice] = useState(current);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const save = () => {
    try {
      const start = typed.trim() ? parseDay(typed) : choice;
      commit(latest => setStart(latest, start));
      notify(start ? `Tracking from ${dayText(start)}.` : 'Showing all payments.');
      onClose();
    } catch (failure) { setError(failure.message); }
  };
  return (
    <Sheet visible title="Start tracking from" onClose={onClose} footer={<Button onPress={save}>Save</Button>}>
      {options.map(([title, time]) => (
        <Row key={title} title={title} detail={time ? dayText(time) : 'Every payment you have'} trailing={<Ionicons name={!typed && choice === time ? 'radio-button-on' : 'radio-button-off'} size={21} color={theme.ink} />} onPress={() => { setTyped(''); setError(''); setChoice(time); }} label={title} />
      ))}
      <View style={{ marginTop: 16 }}><Field label="Or another date" value={typed} onChangeText={value => { setError(''); setTyped(value); }} placeholder="DD/MM/YYYY" /></View>
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginBottom: 12 }}>{error}</Txt>}
      <Txt size="small" color={theme.muted}>Older payments are hidden, not deleted. Unsorted ones from before this date are removed.</Txt>
    </Sheet>
  );
}

export function ResetSheet({ all, commit, notify, onClose }) {
  const theme = useTheme();
  const [scope, setScope] = useState('payments');
  const [error, setError] = useState('');
  const everything = scope === 'everything';
  const attempt = async operation => { try { setError(''); await operation(); } catch (failure) { setError(failure.message); } };
  return (
    <Sheet visible title="Reset Trackit" onClose={onClose} footer={<Button kind="danger" onPress={() => attempt(() => { commit(latest => erase(latest, everything)); notify(everything ? 'Everything was deleted.' : 'All payments were deleted.'); onClose(); })}>{everything ? 'Delete everything' : 'Delete all payments'}</Button>}>
      <Segmented label="What to delete" options={[['payments', 'Payments only'], ['everything', 'Everything']]} value={scope} onChange={setScope} />
      <Txt style={{ marginTop: 16 }}>{everything ? 'Deletes payments, plan, EMIs, goals, want list, family list and your categories.' : 'Deletes sorted and unsorted payments. Your plan, EMIs, goals, family list and categories stay.'}</Txt>
      <Txt color={theme.red} style={{ marginTop: 4, marginBottom: 16 }}>This can't be undone.</Txt>
      <Button kind="secondary" icon="download-outline" onPress={() => attempt(() => exportBackup(all))}>Export a backup first</Button>
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginTop: 12 }}>{error}</Txt>}
    </Sheet>
  );
}
