import React from 'react';
import { View } from 'react-native';
import { toggleGoal } from '../actions.js';
import { money } from '../domain.js';
import { planAmounts } from '../plan.js';
import { useTheme } from '../theme.js';
import { Button, Card, Empty, Progress, Txt, styles } from '../ui.jsx';

const statusText = { active: 'Active', paused: 'Paused', achieved: 'Achieved', cancelled: 'Cancelled' };

export default function Goals({ app }) {
  const theme = useTheme();
  const { data, open, run } = app;
  const { salary, essentials } = planAmounts(data);
  const safetyNet = salary > 0 && essentials > 0 && !data.goals.some(goal => goal.name === 'Emergency fund');
  return (
    <View style={{ gap: 14 }}>
      {data.goals.length ? data.goals.map(goal => (
        <Card key={goal.id} style={{ gap: 12 }}>
          <View style={[styles.inline, { justifyContent: 'space-between' }]}>
            <Txt size="heading">{goal.name}</Txt>
            <Txt size="small" color={goal.status === 'achieved' ? theme.green : theme.muted}>{statusText[goal.status]}</Txt>
          </View>
          <Txt color={theme.muted}>{money(goal.saved_amount)} of {money(goal.target_amount)}</Txt>
          <Progress value={goal.saved_amount / goal.target_amount * 100} color={goal.status === 'achieved' ? theme.green : theme.accent} />
          {['active', 'paused'].includes(goal.status) && (
            <View style={styles.wrap}>
              <Button disabled={goal.status !== 'active'} onPress={() => open('deposit', { goal })}>Add savings</Button>
              <Button kind="secondary" onPress={() => run(current => toggleGoal(current, goal.id))}>{goal.status === 'paused' ? 'Resume' : 'Pause'}</Button>
            </View>
          )}
        </Card>
      )) : <Card><Empty icon="flag-outline" text="No goals yet" /></Card>}
      <Button kind={data.goals.length ? 'secondary' : 'primary'} icon="add" onPress={() => open('goal')}>New goal</Button>
      {safetyNet && <Button kind="plain" onPress={() => open('goal', { initial: { name: 'Emergency fund', amount: String(Math.round(essentials * 3)), monthly: '' } })}>Start an emergency fund (3 months of bills)</Button>}
    </View>
  );
}
