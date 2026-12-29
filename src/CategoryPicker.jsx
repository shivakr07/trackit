import React from 'react';
import { View } from 'react-native';
import { categories, money } from './domain.js';
import { myShare, newGroup } from './group.js';
import { useTheme } from './theme.js';
import { Chip, Field, Segmented, Txt, styles } from './ui.jsx';

function shareText(total, group) {
  try { return `Your share is ${money(myShare(total, group))} of ${money(total)}.`; } catch { return ''; }
}

export default function CategoryPicker({ value, onChange, total, group, onGroupChange }) {
  const theme = useTheme();
  const canGroup = onGroupChange !== undefined;
  return (
    <View style={{ marginBottom: 18 }}>
      <Txt size="small" color={theme.muted} style={{ marginBottom: 8 }}>{group ? 'What was the group expense for?' : 'Category'}</Txt>
      <View style={styles.wrap}>
        {canGroup && <Chip selected={Boolean(group)} icon="people-outline" iconColor={theme.accent} onPress={() => onGroupChange(group ? null : newGroup())}>Group</Chip>}
        {categories.filter(category => !group || category.id !== 'cat-11').map(category => <Chip key={category.id} selected={value === category.id} icon={category.icon} iconColor={category.color} onPress={() => onChange(category.id)}>{category.name}</Chip>)}
      </View>
      {canGroup && group && (
        <View style={{ marginTop: 18 }}>
          <View style={{ marginBottom: 14 }}>
            <Segmented label="Your share" options={[['people', 'Split equally'], ['share', 'I know my share']]} value={group.mode} onChange={mode => onGroupChange({ ...group, mode })} />
          </View>
          {group.mode === 'people'
            ? <Field label="How many people, including you?" numeric value={group.people} onChangeText={people => onGroupChange({ ...group, people })} hint={shareText(total, group)} />
            : <Field label="Your share" numeric value={group.share} onChangeText={share => onGroupChange({ ...group, share })} placeholder="₹0" hint={shareText(total, group)} />}
        </View>
      )}
    </View>
  );
}
