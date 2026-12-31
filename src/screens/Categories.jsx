import React from 'react';
import { View } from 'react-native';
import { removeCategory } from '../categories.js';
import { categories, isNeutral } from '../domain.js';
import { useTheme } from '../theme.js';
import { Button, CategoryIcon, Empty, IconButton, Row, Section, Txt } from '../ui.jsx';

const kind = category => isNeutral({ category_id: category.id }) ? 'Left out of totals' : category.id === 'cat-11' ? 'Money received' : category.essential ? 'Bills' : 'Everyday';

export default function Categories({ app }) {
  const theme = useTheme();
  const { data, open, run } = app;
  const own = data.settings.categories || [];
  return (
    <>
      <Section title="Yours">
        {own.length ? own.map((category, index) => (
          <Row key={category.id} last={index === own.length - 1} leading={<CategoryIcon icon={category.icon} />} title={category.name} detail={kind(category)} trailing={<IconButton icon="trash-outline" label={`Delete ${category.name}`} onPress={() => run(current => removeCategory(current, category.id))} />} />
        )) : <Empty icon="pricetag-outline" text="Add one that fits you" />}
        <View style={{ gap: 10, marginTop: 10 }}>
          <Button icon="add" onPress={() => open('category')}>New category</Button>
          {own.length > 0 && <Txt size="small" color={theme.muted}>Deleting a category keeps its past payments.</Txt>}
        </View>
      </Section>
      <Section title="Built in">
        {categories.map((category, index) => <Row key={category.id} last={index === categories.length - 1} leading={<CategoryIcon icon={category.icon} />} title={category.name} detail={kind(category)} />)}
      </Section>
    </>
  );
}
