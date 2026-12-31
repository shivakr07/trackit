import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from './theme.js';

export const radius = 6;

const textSizes = {
  display: { fontSize: 42, lineHeight: 50, letterSpacing: -1.2, fontFamily: 'Inter_600SemiBold' },
  title: { fontSize: 26, lineHeight: 33, letterSpacing: -0.6, fontFamily: 'Inter_600SemiBold' },
  heading: { fontSize: 18, lineHeight: 25, letterSpacing: -0.2, fontFamily: 'Inter_600SemiBold' },
  strong: { fontSize: 15, lineHeight: 21, fontFamily: 'Inter_500Medium' },
  body: { fontSize: 15, lineHeight: 22, fontFamily: 'Inter_400Regular' },
  small: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter_400Regular' },
};

export function Txt({ size = 'body', color, style, children, ...rest }) {
  const theme = useTheme();
  return <Text {...rest} style={[textSizes[size], { color: color || theme.ink, flexShrink: 1 }, style]}>{children}</Text>;
}

export function IconButton({ icon, label, onPress, color, filled = false }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.iconButton, filled && { backgroundColor: theme.action }, pressed && (filled ? { opacity: 0.75 } : { backgroundColor: theme.line })]}>
      <Ionicons name={icon} size={22} color={color || (filled ? theme.onAction : theme.ink)} />
    </Pressable>
  );
}

export function Button({ children, onPress, kind = 'primary', disabled = false, icon, style }) {
  const theme = useTheme();
  const background = { primary: theme.action, secondary: theme.field, danger: theme.redSoft, plain: 'transparent' }[kind];
  const color = { primary: theme.onAction, secondary: theme.ink, danger: theme.red, plain: theme.muted }[kind];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={typeof children === 'string' ? children : undefined} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, { backgroundColor: background, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }, style]}>
      {icon && <Ionicons name={icon} size={20} color={color} />}
      <Txt size="strong" color={color} style={{ textAlign: 'center' }}>{children}</Txt>
    </Pressable>
  );
}

export function Card({ children, style }) {
  const theme = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }, style]}>{children}</View>;
}

export function Section({ title, action, children }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <Txt size="strong" accessibilityRole="header">{title}</Txt>
        {action}
      </View>
      {children}
    </View>
  );
}

export function CategoryIcon({ icon, size = 40 }) {
  const theme = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: theme.field, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.46} color={theme.ink} />
    </View>
  );
}

export function Row({ leading, title, detail, trailing, onPress, last = false, label }) {
  const theme = useTheme();
  const content = (
    <>
      {leading}
      <View style={styles.grow}>
        <Txt size="strong">{title}</Txt>
        {detail ? <Txt size="small" color={theme.muted}>{detail}</Txt> : null}
      </View>
      {typeof trailing === 'string' ? <Txt size="strong">{trailing}</Txt> : trailing}
    </>
  );
  const rowStyle = [styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.line }];
  if (!onPress) return <View style={rowStyle}>{content}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [...rowStyle, pressed && { opacity: 0.6 }]}>{content}</Pressable>;
}

export function Field({ label, value, onChangeText, numeric = false, multiline = false, placeholder, secure = false, hint }) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Txt size="small" color={theme.muted} style={{ marginBottom: 6 }}>{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        value={String(value ?? '')}
        onChangeText={onChangeText}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        multiline={multiline}
        secureTextEntry={secure}
        autoCapitalize={secure ? 'none' : 'sentences'}
        autoCorrect={!secure}
        placeholder={placeholder}
        placeholderTextColor={theme.faint}
        style={[styles.input, { backgroundColor: theme.card, borderColor: theme.line, color: theme.ink }, multiline && { minHeight: 110, textAlignVertical: 'top' }]}
      />
      {hint ? <Txt size="small" color={theme.muted} style={{ marginTop: 6 }}>{hint}</Txt> : null}
    </View>
  );
}

export function Chip({ children, selected = false, onPress, icon, label = children }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={[styles.chip, { backgroundColor: selected ? theme.action : 'transparent', borderColor: selected ? theme.action : theme.line }]}>
      {icon && <Ionicons name={icon} size={16} color={selected ? theme.onAction : theme.muted} />}
      <Txt size="small" color={selected ? theme.onAction : theme.ink} style={{ fontFamily: 'Inter_500Medium' }}>{children}</Txt>
    </Pressable>
  );
}

export function Segmented({ options, value, onChange, label }) {
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, { backgroundColor: theme.field }]}>
      {options.map(([key, text, name = text]) => (
        <Pressable key={key} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: value === key }} onPress={() => onChange(key)} style={[styles.segment, value === key && { backgroundColor: theme.raised }]}>
          <Txt size="small" color={value === key ? theme.ink : theme.muted} style={{ fontFamily: 'Inter_500Medium', textAlign: 'center' }}>{text}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

export function Progress({ value, color }) {
  const theme = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: theme.line }]}>
      <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, value || 0))}%`, backgroundColor: color || theme.accent }]} />
    </View>
  );
}

export function Empty({ icon = 'receipt-outline', text }) {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={34} color={theme.faint} />
      <Txt color={theme.muted} style={{ textAlign: 'center' }}>{text}</Txt>
    </View>
  );
}

export function Sheet({ visible, title, onClose, children, footer }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[styles.overlay, { backgroundColor: theme.overlay }]}>
        <View style={[styles.sheet, { backgroundColor: theme.card, paddingBottom: Math.max(20, insets.bottom + 12) }]}>
          <View style={styles.sheetHeading}>
            <Txt size="heading" accessibilityRole="header" style={styles.grow}>{title}</Txt>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 12 }}>{children}</ScrollView>
          {footer}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconButton: { width: 48, height: 48, borderRadius: radius, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 50, paddingHorizontal: 20, paddingVertical: 12, borderRadius: radius, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  card: { borderRadius: radius, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 16 },
  section: { marginTop: 8 },
  sectionHeading: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  row: { minHeight: 64, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 14 },
  field: { marginBottom: 16 },
  input: { minHeight: 52, borderRadius: radius, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, fontFamily: 'Inter_400Regular' },
  chip: { minHeight: 42, borderRadius: radius, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  segmented: { flexDirection: 'row', borderRadius: radius, padding: 3 },
  segment: { flex: 1, minHeight: 42, borderRadius: 4, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  empty: { minHeight: 140, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16 },
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 600, maxHeight: '90%', borderTopLeftRadius: radius, borderTopRightRadius: radius, paddingHorizontal: 20, paddingTop: 16 },
  sheetHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
});
