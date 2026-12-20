import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Sparkles, WifiOff } from 'lucide-react-native';
import { fonts } from '@/design/tokens';
import { Text } from '@/components/ui/Text';
import type { AiMode } from './service';

interface AiModelBadgeProps {
  mode: AiMode;
  provider?: string;
  model?: string;
  offlineLabel?: string;
}

function providerLabel(provider?: string, model?: string): string {
  if (provider === 'openai') return 'OpenAI';
  if (provider === 'anthropic') return 'Anthropic';
  if (provider === 'gemini' || (!provider && model?.toLowerCase().includes('gemini'))) return 'Gemini';
  if (provider && provider.trim()) return provider.trim();
  return 'Gemini';
}

export function AiModelBadge({
  mode,
  provider,
  model,
  offlineLabel = 'Modo local · configurar servidor',
}: AiModelBadgeProps) {
  const router = useRouter();

  if (mode === 'api') {
    const label = model ? `${providerLabel(provider, model)} · ${model}` : providerLabel(provider, model);
    return (
      <View style={styles.apiPill}>
        <Sparkles size={11} color="#C8A858" strokeWidth={1.8} />
        <Text style={styles.apiText} numberOfLines={1}>
          {label}
        </Text>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={offlineLabel}
      onPress={() => router.push('/settings')}
      style={({ pressed }) => [styles.localPill, { opacity: pressed ? 0.7 : 1 }]}
    >
      <WifiOff size={11} color="#7A7A7A" strokeWidth={1.7} />
      <Text style={styles.localText} numberOfLines={1}>
        {offlineLabel}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  apiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: '#2A2A2A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  apiText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 14,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  localPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0C0C0C',
    borderWidth: 1,
    borderColor: '#242424',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  localText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 14,
    color: '#B3B3B3',
    flexShrink: 1,
  },
});
