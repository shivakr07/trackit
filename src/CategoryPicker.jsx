import React, { useState } from 'react';
import { View } from 'react-native';
import { categoriesFor, moneyBack, money, notCounted } from './domain.js';
import { FriendsField } from './Friends.jsx';
import { parseNames } from './friends.js';
import { myShare, newGroup } from './group.js';
import NewCategory from './NewCategory.jsx';
import { ReturnPicker } from './PaymentParts.jsx';
import { useTheme } from './theme.js';
import { Chip, Field, Segmented, Txt, styles } from './ui.jsx';

function shareText(total, group) {
  try { return `Your share is ${money(myShare(total, group))} of ${money(total)}.`; } catch { return ''; }
}

export default function CategoryPicker({ data, all, commit, type, date, hint, value, onChange, onAdding, total, group, onGroupChange, forId, onForChange }) {
  const theme = useTheme();
  const [adding, setOpen] = useState(false);
  const setAdding = open => { setOpen(open); onAdding(open); };
  const canGroup = type === 'debit';
  if (adding) return <View style={{ marginBottom: 18 }}><NewCategory data={data} commit={commit} onDone={category => { setAdding(false); onChange(category.id); }} onCancel={() => setAdding(false)} /></View>;
  return (
    <View style={{ marginBottom: 18 }}>
      <Txt size="small" color={theme.muted} style={{ marginBottom: 8 }}>{group ? 'What was the group expense for?' : hint || 'Category'}</Txt>
      <View style={styles.wrap}>
        {canGroup && <Chip selected={Boolean(group)} icon="people-outline" onPress={() => onGroupChange(group ? null : newGroup())}>Group</Chip>}
        {categoriesFor(data, type).map(category => <Chip key={category.id} selected={value === category.id} icon={category.icon} onPress={() => onChange(category.id)}>{category.name}</Chip>)}
        <Chip icon="add" onPress={() => setAdding(true)}>New</Chip>
      </View>
      {value === notCounted && <Txt size="small" color={theme.muted} style={{ marginTop: 12 }}>Left out of your totals. Use it for card bills and moves between your own accounts.</Txt>}
      {value === moneyBack && type === 'credit' && (
        <>
          <Txt size="small" color={theme.muted} style={{ marginTop: 12 }}>For refunds and friends paying you back. It isn't counted as income.</Txt>
          <ReturnPicker all={all} amount={total} date={date} value={forId} onChange={onForChange} />
        </>
      )}
      {canGroup && group && (
        <View style={{ marginTop: 18 }}>
          <View style={{ marginBottom: 14 }}>
            <Segmented label="Your share" options={[['people', 'Split equally'], ['share', 'I know my share']]} value={group.mode} onChange={mode => onGroupChange({ ...group, mode })} />
          </View>
          {group.mode === 'people'
            ? <Field label="How many people, including you?" numeric value={group.people} onChangeText={people => onGroupChange({ ...group, people })} placeholder={parseNames(group.names).length ? String(parseNames(group.names).length + 1) : ''} hint={shareText(total, group)} />
            : <Field label="Your share" numeric value={group.share} onChangeText={share => onGroupChange({ ...group, share })} placeholder="₹0" hint={shareText(total, group)} />}
          <FriendsField data={data} all={all} commit={commit} total={total} group={group} onChange={onGroupChange} />
        </View>
      )}
    </View>
  );
}
