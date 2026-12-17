import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Check, ChevronLeft } from 'lucide-react-native';
import type { RecommendationMix } from '@mind/core';
import { colors, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Chip } from '@/components/ui/Chip';
import { MindMark } from '@/components/ui/Logo';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { CharacterPortrait } from '@/components/content/CharacterPortrait';
import { CATEGORIES } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';

const MIXES: { id: string; label: string; detail: string; mix: RecommendationMix }[] = [
  { id: 'balanced', label: 'Equilibrado', detail: '65% conhecimento · 25% descobertas · 10% entretenimento', mix: { knowledge: 65, discovery: 25, entertainment: 10 } },
  { id: 'knowledge', label: 'Mais conhecimento', detail: '80% conhecimento · 15% descobertas · 5% entretenimento', mix: { knowledge: 80, discovery: 15, entertainment: 5 } },
  { id: 'discovery', label: 'Mais descobertas', detail: '50% conhecimento · 35% descobertas · 15% entretenimento', mix: { knowledge: 50, discovery: 35, entertainment: 15 } },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const completeOnboarding = useProfileStore((state) => state.completeOnboarding);
  const skipOnboarding = useProfileStore((state) => state.skipOnboarding);
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [favorites, setFavorites] = useState<string[]>(['philosophy', 'psychology', 'science']);
  const [mixId, setMixId] = useState('balanced');
  const [hideShorts, setHideShorts] = useState(true);
  const [reduceEntertainment, setReduceEntertainment] = useState(false);

  const finish = () => {
    const mix = MIXES.find((item) => item.id === mixId)?.mix;
    completeOnboarding({
      displayName: name,
      favoriteCategoryIds: favorites,
      hideShorts,
      reduceEntertainment,
      ...(mix ? { mix } : {}),
    });
    router.replace('/(tabs)');
  };

  const skip = () => {
    skipOnboarding();
    router.replace('/(tabs)');
  };

  return (
    <Screen>
      <View style={styles.top}>
        {step > 0 ? (
          <Pressable onPress={() => setStep((value) => Math.max(0, value - 1))} hitSlop={12} accessibilityLabel="Voltar">
            <ChevronLeft size={21} color={colors.textSecondary} strokeWidth={1.6} />
          </Pressable>
        ) : (
          <View style={{ width: 21 }} />
        )}
        <View style={styles.dots}>
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              style={[
                styles.dot,
                { backgroundColor: index === step ? colors.text : colors.lineStrong, width: index === step ? 16 : 4 },
              ]}
            />
          ))}
        </View>
        <Pressable onPress={skip} hitSlop={12} accessibilityRole="button">
          <Text variant="caption" color={colors.textMuted}>
            Pular
          </Text>
        </Pressable>
      </View>

      {step === 0 ? (
        <View style={styles.center}>
          <MindMark size={64} />
          <Text variant="label" color={colors.textMuted} style={{ marginTop: 28 }}>
            MIND
          </Text>
          <Text variant="title" align="center" style={{ marginTop: 14 }}>
            Menos distrações.{'\n'}Mais conhecimento.{'\n'}Mais ação.
          </Text>
          <Text variant="small" color={colors.textMuted} align="center" style={{ marginTop: 16, maxWidth: 300 }}>
            Um lugar para assistir com intenção, transformar o que você vê em conhecimento e aplicar no mundo real.
          </Text>
          <Button label="Começar" fullWidth onPress={() => setStep(1)} style={{ marginTop: 36, maxWidth: 320 }} />
          <Button
            label="Já tenho conta"
            variant="ghost"
            onPress={() => router.push('/auth')}
            style={{ marginTop: 4 }}
          />
          <Text variant="caption" color={colors.textMuted} align="center" style={{ marginTop: 6, maxWidth: 300 }}>
            Sem conta online configurada, seu perfil fica neste dispositivo. Você pode conectar um servidor depois.
          </Text>
        </View>
      ) : step === 1 ? (
        <View style={{ marginTop: space.xxl, gap: space.xl }}>
          <View style={{ gap: 6 }}>
            <Text variant="title">Como você quer ser chamado?</Text>
            <Text variant="small" color={colors.textMuted}>
              Só para personalizar a experiência. Nada é enviado a lugar nenhum sem você configurar um servidor.
            </Text>
          </View>
          <Field
            value={name}
            onChangeText={setName}
            placeholder="Seu nome"
            autoCapitalize="words"
            maxLength={40}
            returnKeyType="done"
          />
          <View style={{ gap: 10 }}>
            <Text variant="bodyStrong">O que te interessa?</Text>
            <Text variant="caption" color={colors.textMuted}>
              Escolha quantas quiser. Isso orienta as recomendações, não cria um feed infinito.
            </Text>
            <View style={styles.wrap}>
              {CATEGORIES.slice(0, 18).map((category) => (
                <Chip
                  key={category.id}
                  label={category.label}
                  selected={favorites.includes(category.id)}
                  onPress={() =>
                    setFavorites((current) =>
                      current.includes(category.id)
                        ? current.filter((id) => id !== category.id)
                        : [...current, category.id],
                    )
                  }
                />
              ))}
            </View>
          </View>
          <Button label="Continuar" fullWidth onPress={() => setStep(2)} />
        </View>
      ) : (
        <View style={{ marginTop: space.xxl, gap: space.xl }}>
          <View style={{ gap: 6 }}>
            <Text variant="title">Como você quer seu feed?</Text>
            <Text variant="small" color={colors.textMuted}>
              Você pode mudar tudo depois em Configurações. O padrão é o mais calmo.
            </Text>
          </View>

          <View style={{ gap: 8 }}>
            {MIXES.map((item) => {
              const active = item.id === mixId;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setMixId(item.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.mix,
                    { borderColor: active ? colors.text : colors.line, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">{item.label}</Text>
                    <Text variant="caption" color={colors.textMuted}>
                      {item.detail}
                    </Text>
                  </View>
                  {active ? <Check size={16} color={colors.text} strokeWidth={1.8} /> : null}
                </Pressable>
              );
            })}
          </View>

          <View>
            <SwitchRow
              title="Ocultar Shorts"
              description="Vídeos curtos e loops ficam fora das recomendações."
              value={hideShorts}
              onValueChange={setHideShorts}
            />
            <SwitchRow
              title="Reduzir entretenimento"
              description="Menos conteúdo casual no mix."
              value={reduceEntertainment}
              onValueChange={setReduceEntertainment}
            />
          </View>

          <View style={{ alignItems: 'center', gap: 6 }}>
            <CharacterPortrait size={150} />
            <Text variant="caption" color={colors.textMuted}>
              Seu personagem começa simples. Você personaliza depois.
            </Text>
          </View>

          <Button label="Entrar no MIND" fullWidth onPress={finish} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { height: 4, borderRadius: 2 },
  center: { alignItems: 'center', paddingTop: 48 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mix: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: 12,
    backgroundColor: colors.surface,
  },
});
