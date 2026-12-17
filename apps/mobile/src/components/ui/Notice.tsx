import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, space } from '@/design/tokens';
import { Text } from './Text';

interface NoticeProps {
  title: string;
  body: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  tone?: 'neutral' | 'attention';
}

/**
 * Used whenever something is not configured or is demo data. MIND never
 * pretends an integration is live when it is not.
 */
export function Notice({ title, body, icon, action, tone = 'neutral' }: NoticeProps) {
  return (
    <View style={[styles.wrap, { borderColor: tone === 'attention' ? colors.goldDim : colors.line }]}>
      <View style={styles.head}>
        {icon ? <View style={{ marginTop: 1 }}>{icon}</View> : null}
        <Text variant="bodyStrong" style={{ flex: 1 }}>
          {title}
        </Text>
      </View>
      <Text variant="caption" color={colors.textMuted}>
        {body}
      </Text>
      {action ? <View style={{ marginTop: 4 }}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: space.md,
    gap: 6,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
});
