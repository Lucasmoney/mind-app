import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '@/design/tokens';
import { Text } from './Text';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text variant="subheading" align="center">
        {title}
      </Text>
      <Text variant="small" color={colors.textMuted} align="center" style={{ maxWidth: 300 }}>
        {description}
      </Text>
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 8,
  },
  icon: {
    marginBottom: 4,
    opacity: 0.8,
  },
});
