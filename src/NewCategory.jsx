import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addCategory, categoryIcons, createCategory } from './categories.js';
import { useTheme } from './theme.js';
import { Button, Field, Segmented, Txt, radius, styles } from './ui.jsx';

export default function NewCategory({ data, commit, onDone, onCancel }) {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(categoryIcons[0]);
  const [kind, setKind] = useState('fun');
  const [error, setError] = useState('');
  const save = () => {
    try {
      const category = createCategory(data, { name, icon, essential: kind === 'essentials' });
      commit(current => addCategory(current, category));
      onDone(category);
    } catch (failure) { setError(failure.message); }
  };
  return (
    <View>
      <Field label="Category name" value={name} onChangeText={value => { setError(''); setName(value); }} placeholder="Pets, gym, gifts" />
      <View accessibilityRole="radiogroup" accessibilityLabel="Icon" style={[styles.wrap, { marginBottom: 16 }]}>
        {categoryIcons.map(option => (
          <Pressable key={option} accessibilityRole="radio" accessibilityLabel={option.replace('-outline', '').replaceAll('-', ' ')} accessibilityState={{ checked: icon === option }} onPress={() => setIcon(option)} style={{ width: 46, height: 46, borderRadius: radius, borderWidth: 1, borderColor: icon === option ? theme.action : theme.line, backgroundColor: icon === option ? theme.action : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={option} size={20} color={icon === option ? theme.onAction : theme.ink} />
          </Pressable>
        ))}
      </View>
      <Txt size="small" color={theme.muted} style={{ marginBottom: 6 }}>Counts as</Txt>
      <Segmented label="Counts as" options={[['fun', 'Everyday'], ['essentials', 'Bills']]} value={kind} onChange={setKind} />
      {error !== '' && <Txt accessibilityRole="alert" color={theme.red} style={{ marginTop: 12 }}>{error}</Txt>}
      <View style={{ gap: 4, marginTop: 16 }}>
        <Button onPress={save}>Add category</Button>
        {onCancel && <Button kind="plain" onPress={onCancel}>Cancel</Button>}
      </View>
    </View>
  );
}
