import React from 'react';
import { View } from 'react-native';
import type { AiFailure } from '@mind/core';
import { colors } from '@/design/tokens';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { aiErrorCopy } from './copy';

export function AiErrorNotice({ error, action }: { error: AiFailure; action?: React.ReactNode }) {
  const copy = aiErrorCopy(error);
  return (
    <View style={{ marginTop: 16, gap: 8 }}>
      <Notice title={copy.title} body={copy.body} action={action} />
      {error.setupHint ? <Notice title="Como configurar" body={error.setupHint} /> : null}
    </View>
  );
}

export function PanelSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 7 }}>
      <Text variant="micro" color={colors.textMuted}>
        {title.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}
