import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import {
  ArrowLeft,
  ChevronRight,
  KeyRound,
  RefreshCw,
  Shield,
} from 'lucide-react-native';
import type { RecommendationMix } from '@mind/core';
import { levelFromXp } from '@mind/core';
import { colors, radius, space } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { SwitchRow } from '@/components/ui/SwitchRow';
import { Chip } from '@/components/ui/Chip';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { CATEGORIES } from '@/data/demo/catalog';
import { useProfileStore } from '@/state/profile';
import { useEconomyStore } from '@/state/economy';
import { useLibraryStore } from '@/state/library';
import { useMusicStore } from '@/state/music';
import { useSessionStore } from '@/state/session';
import { UpdatesSection } from '@/features/updates/UpdatesSection';
import { useUiStore } from '@/state/ui';
import { clearLocalData } from '@/data/local/storage';
import {
  getApiUrl,
  getIsApiConfigured,
  clearSessionTokens,
  setCustomApiUrl,
  testApiConnection,
  type HealthIntegrations,
} from '@/services/apiClient';
import { cancelReminders, scheduleDailyReminder } from '@/services/reminders';
import { fetchAiProvidersStatus, type AiProvidersStatus } from '@/features/ai/service';
import { syncAll } from '@/services/syncService';
import {
  CURRENT_APP_VERSION,
  GITHUB_REPO,
  checkLatestRelease,
  downloadAndInstallApk,
} from '@/services/githubUpdater';

const MIXES: { id: string; label: string; mix: RecommendationMix }[] = [
  { id: 'balanced', label: 'Equilibrado 65/25/10', mix: { knowledge: 65, discovery: 25, entertainment: 10 } },
  { id: 'knowledge', label: 'Conhecimento 80/15/5', mix: { knowledge: 80, discovery: 15, entertainment: 5 } },
  { id: 'discovery', label: 'Descobertas 50/35/15', mix: { knowledge: 50, discovery: 35, entertainment: 15 } },
];

const REMINDER_HOURS = [8, 12, 18, 21];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: space.xxl, gap: 8 }}>
      <Text variant="micro" color={colors.textMuted}>{title}</Text>
      <View>{children}</View>
    </View>
  );
}

function LinkRow({
  label,
  value,
  onPress,
  danger,
}: {
  label: string;
  value?: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text variant="small" color={danger ? colors.danger : colors.text} style={{ flex: 1 }}>{label}</Text>
      {value ? <Text variant="caption" color={colors.textMuted}>{value}</Text> : null}
      <ChevronRight size={14} color={colors.textMuted} />
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const displayName = useProfileStore((state) => state.displayName);
  const preferences = useProfileStore((state) => state.preferences);
  const setPreferences = useProfileStore((state) => state.setPreferences);
  const toggleFavorite = useProfileStore((state) => state.toggleFavoriteCategory);
  const toggleHidden = useProfileStore((state) => state.toggleHiddenCategory);
  const setBlockedKeywords = useProfileStore((state) => state.setBlockedKeywords);
  const setMix = useProfileStore((state) => state.setMix);
  const economy = useEconomyStore();
  const library = useLibraryStore();
  const music = useMusicStore();
  const sessionUser = useSessionStore((state) => state.user);
  const sessionStatus = useSessionStore((state) => state.status);
  const logout = useSessionStore((state) => state.logout);
  const showToast = useUiStore((state) => state.showToast);

  const [sheet, setSheet] = useState<'favorites' | 'hidden' | null>(null);
  const [keyword, setKeyword] = useState('');
  const [aiStatus, setAiStatus] = useState<AiProvidersStatus | null>(null);
  const [aiStatusNote, setAiStatusNote] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [serverInput, setServerInput] = useState(() => getApiUrl());
  const [serverTesting, setServerTesting] = useState(false);
  const [serverStatus, setServerStatus] = useState<{
    ok: boolean;
    message: string;
    integrations?: HealthIntegrations;
  } | null>(null);

  const handleSaveServerUrl = async () => {
    setServerTesting(true);
    const cleaned = serverInput.trim();
    if (!cleaned) {
      setCustomApiUrl('');
      setServerStatus({ ok: false, message: 'Servidor removido. App voltou para modo offline.' });
      setServerTesting(false);
      showToast('Servidor removido.');
      return;
    }
    const res = await testApiConnection(cleaned);
    if (res.ok) {
      setCustomApiUrl(res.url);
      setServerInput(res.url);
      setServerStatus({ ok: true, message: res.message, integrations: res.integrations });
      showToast('Servidor MIND conectado!');
      void loadAiStatus();
    } else {
      setCustomApiUrl(res.url);
      setServerStatus({ ok: false, message: res.message });
      showToast(res.message, 'error');
    }
    setServerTesting(false);
  };

  const loadAiStatus = useCallback(async () => {
    setAiLoading(true);
    const res = await fetchAiProvidersStatus();
    setAiLoading(false);
    if (res.ok) {
      setAiStatus(res.value);
      setAiStatusNote(null);
    } else {
      setAiStatus(null);
      setAiStatusNote(res.message);
    }
  }, []);

  useEffect(() => {
    void loadAiStatus();
  }, [loadAiStatus, sessionStatus]);

  const level = levelFromXp(economy.economy.xp);

  const addKeyword = () => {
    const value = keyword.trim();
    if (!value || preferences.blockedKeywords.includes(value)) return;
    setBlockedKeywords([...preferences.blockedKeywords, value]);
    setKeyword('');
  };

  const toggleNotifications = async (value: boolean) => {
    setPreferences({ notificationsEnabled: value });
    if (value) {
      const result = await scheduleDailyReminder(preferences.reminderHour ?? 20);
      if (!result.ok) {
        setPreferences({ notificationsEnabled: false });
        showToast(result.message ?? 'Não foi possível agendar.', 'error');
      } else {
        showToast('Lembrete diário agendado.');
      }
    } else {
      await cancelReminders();
      showToast('Lembretes cancelados.');
    }
  };

  const chooseHour = async (hour: number) => {
    setPreferences({ reminderHour: hour });
    if (preferences.notificationsEnabled) {
      const result = await scheduleDailyReminder(hour);
      if (!result.ok) showToast(result.message ?? 'Falha ao reagendar.', 'error');
    }
  };

  const exportData = async () => {
    try {
      const payload = {
        app: 'MIND',
        version: '0.1.0',
        exportedAt: new Date().toISOString(),
        profile: {
          displayName,
          title: useProfileStore.getState().title,
          equipped: useProfileStore.getState().equipped,
          preferences,
        },
        economy: {
          xp: economy.economy.xp,
          coins: economy.economy.coins,
          ledger: economy.ledger,
          inventory: economy.inventory,
          redeemed: economy.redeemed,
          personalRewards: economy.personalRewards,
          missions: economy.missions,
          evidence: economy.evidence,
        },
        library: JSON.parse(library.exportAll()).library,
        music: { favorites: music.favorites, playlists: music.playlists, recent: music.recent },
      };
      const file = new File(Paths.cache, `mind-export-${Date.now()}.json`);
      await file.write(JSON.stringify(payload, null, 2));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Exportar dados do MIND' });
      } else {
        showToast('Compartilhamento indisponível neste dispositivo.', 'error');
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Falha ao exportar.', 'error');
    }
  };

  const eraseEverything = () => {
    Alert.alert(
      'Apagar todos os dados locais?',
      'Perfil, biblioteca, moedas, histórico e preferências serão apagados deste dispositivo. Não pode ser desfeito.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar tudo',
          style: 'destructive',
          onPress: () => {
            useProfileStore.getState().resetProfile();
            useEconomyStore.getState().resetEconomy();
            useLibraryStore.getState().resetLibrary();
            useMusicStore.getState().resetMusic();
            clearLocalData();
            void clearSessionTokens();
            router.replace('/onboarding');
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <Text variant="caption" color={colors.textMuted}>Configurações</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={{ marginTop: 8, gap: 6 }}>
        <Text variant="title">Configurações</Text>
        <Text variant="small" color={colors.textMuted}>Tudo que o MIND sabe sobre você cabe aqui.</Text>
      </View>

      <Section title="CONTA">
        <LinkRow label="Perfil e personagem" value={displayName} onPress={() => router.push('/profile')} />
        {sessionUser ? (
          <>
            <LinkRow label="Conta online" value={sessionUser.email} onPress={() => router.push('/auth')} />
            <LinkRow
              label="Sair da conta"
              onPress={() => {
                void logout().then(() => showToast('Sessão encerrada. Seus dados locais continuam aqui.'));
              }}
            />
          </>
        ) : (
          <LinkRow
            label="Entrar em conta online"
            value={getIsApiConfigured() ? 'disponível' : 'requer servidor'}
            onPress={() => router.push('/auth')}
          />
        )}
        <View style={{ paddingVertical: 12, gap: 6 }}>
          <Text variant="small">Conta {sessionUser ? 'online conectada' : 'local'}</Text>
          <Text variant="caption" color={colors.textMuted}>
            {sessionUser
              ? `Sessão ativa para ${sessionUser.email}. O token fica no SecureStore do dispositivo.`
              : getIsApiConfigured()
                ? `Backend configurado em ${getApiUrl()}. Você pode entrar ou continuar localmente.`
                : 'Configure o endereço do servidor em Integrações e IA abaixo para ativar YouTube real e IA generativa.'}
          </Text>
          <Text variant="caption" color={colors.textMuted}>Nível {level.level} · {economy.economy.xp} XP · {economy.economy.coins} moedas</Text>
        </View>
      </Section>

      <Section title="CONTEÚDO">
        <LinkRow
          label="Categorias favoritas"
          value={`${preferences.favoriteCategoryIds.length}`}
          onPress={() => setSheet('favorites')}
        />
        <LinkRow
          label="Categorias ocultas"
          value={`${preferences.hiddenCategoryIds.length}`}
          onPress={() => setSheet('hidden')}
        />
        <View style={{ paddingVertical: 12, gap: 10 }}>
          <Text variant="small">Palavras-chave bloqueadas</Text>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <Field
              value={keyword}
              onChangeText={setKeyword}
              placeholder="Adicionar palavra"
              containerStyle={{ flex: 1 }}
              onSubmitEditing={addKeyword}
              returnKeyType="done"
            />
            <Button label="Adicionar" size="sm" variant="secondary" onPress={addKeyword} style={{ height: 46 }} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {preferences.blockedKeywords.map((word) => (
              <Pressable
                key={word}
                onPress={() => setBlockedKeywords(preferences.blockedKeywords.filter((item) => item !== word))}
                style={{ borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 }}
              >
                <Text variant="caption">{word} ×</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ paddingVertical: 12, gap: 10 }}>
          <Text variant="small">Distribuição de recomendações</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {MIXES.map((item) => {
              const active =
                item.mix.knowledge === preferences.mix.knowledge &&
                item.mix.discovery === preferences.mix.discovery &&
                item.mix.entertainment === preferences.mix.entertainment;
              return <Chip key={item.id} label={item.label} selected={active} onPress={() => setMix(item.mix)} />;
            })}
          </View>
        </View>
        <SwitchRow
          title="Priorizar educativo"
          value={preferences.prioritizeEducational}
          onValueChange={(value) => setPreferences({ prioritizeEducational: value })}
        />
        <SwitchRow
          title="Reduzir entretenimento"
          value={preferences.reduceEntertainment}
          onValueChange={(value) => setPreferences({ reduceEntertainment: value })}
        />
        <SwitchRow
          title="Ocultar Shorts"
          value={preferences.hideShorts}
          onValueChange={(value) => setPreferences({ hideShorts: value })}
        />
        <SwitchRow
          title="Ocultar conteúdo infantil"
          value={preferences.hideKids}
          onValueChange={(value) => setPreferences({ hideKids: value })}
        />
      </Section>

      <Section title="REPRODUÇÃO">
        <SwitchRow
          title="Reprodução automática"
          description="Desligada por padrão. O MIND não inicia vídeos sozinho depois de outro."
          value={preferences.autoplay}
          onValueChange={(value) => setPreferences({ autoplay: value })}
        />
      </Section>

      <Section title="NOTIFICAÇÕES">
        <SwitchRow
          title="Lembrete diário"
          description="Um aviso local, opcional, no horário escolhido. Nada de marketing."
          value={preferences.notificationsEnabled}
          onValueChange={(value) => void toggleNotifications(value)}
        />
        {preferences.notificationsEnabled ? (
          <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 10, flexWrap: 'wrap' }}>
            {REMINDER_HOURS.map((hour) => (
              <Chip
                key={hour}
                label={`${hour}:00`}
                selected={(preferences.reminderHour ?? 20) === hour}
                onPress={() => void chooseHour(hour)}
              />
            ))}
          </View>
        ) : null}
      </Section>

      <Section title="PRIVACIDADE E DADOS">
        <LinkRow label="Exportar meus dados" value="JSON" onPress={() => void exportData()} />
        <LinkRow label="Conta Google / YouTube" value="opcional" onPress={() => router.push('/google')} />
        <LinkRow
          label="Limpar histórico de vídeos"
          onPress={() =>
            Alert.alert('Limpar histórico?', 'Resumos, anotações e mapas continuam salvos.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Limpar', style: 'destructive', onPress: () => { library.clearHistory(); showToast('Histórico limpo.'); } },
            ])
          }
        />
        <LinkRow label="Apagar todos os dados locais" danger onPress={eraseEverything} />
        <View style={{ paddingVertical: 12, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <Shield size={14} color={colors.textMuted} style={{ marginTop: 2 }} />
            <Text variant="caption" color={colors.textMuted} style={{ flex: 1 }}>
              O MIND não vende dados pessoais e não coleta o que não precisa. Neste build, nada sai do dispositivo:
              não há servidor configurado nem rastreamento.
            </Text>
          </View>
        </View>
      </Section>

      <Section title="INTEGRAÇÕES E IA">
        <View style={{ gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}>
          <Text variant="small">Servidor MIND (YouTube + IA real)</Text>
          <Text variant="caption" color={colors.textMuted}>
            Cole o endereço do backend (ex.: http://192.168.0.10:3000) para ativar busca real do YouTube, OAuth e IA generativa sem recompilar o APK.
          </Text>
          <Field
            value={serverInput}
            onChangeText={setServerInput}
            placeholder="http://192.168.0.10:3000"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!serverInput.trim() ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip
                label="Rede local: 192.168.50.105:3001"
                onPress={() => setServerInput('http://192.168.50.105:3001')}
              />
            </View>
          ) : null}
          <Button
            label={serverTesting ? 'Testando conexão…' : 'Testar e salvar servidor'}
            size="sm"
            variant="secondary"
            disabled={serverTesting}
            onPress={() => void handleSaveServerUrl()}
          />
          {serverStatus ? (
            <View style={{ gap: 4 }}>
              <Text variant="caption" color={serverStatus.ok ? colors.positive : colors.danger}>
                {serverStatus.message}
              </Text>
              {serverStatus.integrations ? (
                <Text variant="caption" color={colors.textMuted}>
                  YouTube API: {serverStatus.integrations.youtubeSearch ? 'Ativa ✓' : 'Sem YOUTUBE_API_KEY'} · OAuth:{' '}
                  {serverStatus.integrations.googleOAuth ? 'Ativo ✓' : 'Sem credencial'} · IA:{' '}
                  {serverStatus.integrations.aiProvider ?? 'Sem chave'}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
        <LinkRow
          label="Conectar minha conta do YouTube"
          value="OAuth"
          onPress={() => router.push('/youtube-connect' as never)}
        />
        <LinkRow
          label="Meus canais"
          value="inscrições"
          onPress={() => router.push('/my-channels' as never)}
        />
        {sessionStatus === 'signed_in' && getIsApiConfigured() ? (
          <LinkRow
            label="Sincronizar biblioteca e progresso"
            value="agora"
            onPress={() => {
              void syncAll().then(() => showToast('Sincronização concluída.'));
            }}
          />
        ) : null}
        <View style={{ gap: 8, paddingVertical: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <KeyRound size={14} color={aiStatus?.configured ? colors.positive : colors.textMuted} />
              <Text variant="small">
                {aiLoading
                  ? 'Consultando provedores de IA…'
                  : aiStatus?.activeProvider
                    ? `IA ativa: ${aiStatus.activeProvider.id} (${aiStatus.activeProvider.model})`
                    : aiStatus && !aiStatus.configured
                      ? 'Nenhum provedor de IA ativo no servidor'
                      : getIsApiConfigured()
                        ? 'Backend configurado'
                        : 'Modo offline / local'}
              </Text>
            </View>
            {getIsApiConfigured() && sessionStatus === 'signed_in' ? (
              <Pressable onPress={() => void loadAiStatus()} hitSlop={8} accessibilityLabel="Atualizar status de IA">
                <RefreshCw size={14} color={colors.textMuted} strokeWidth={1.5} />
              </Pressable>
            ) : null}
          </View>

          {aiStatus ? (
            <View style={{ gap: 6 }}>
              <Text variant="caption" color={colors.textMuted}>
                Provedores configurados:{' '}
                {aiStatus.providers.filter((p) => p.configured).map((p) => `${p.id} (${p.model})`).join(' · ') || 'nenhum'}
              </Text>
              <Text variant="caption" color={colors.textMuted}>
                Uso hoje: {aiStatus.usage.today.requests} requisições ·{' '}
                {aiStatus.usage.today.inputTokens + aiStatus.usage.today.outputTokens} tokens
              </Text>
              {aiStatus.setupRequired ? (
                <Text variant="caption" color={colors.textMuted}>
                  {aiStatus.setupRequired.hint}
                </Text>
              ) : null}
            </View>
          ) : (
            <Text variant="caption" color={colors.textMuted}>
              {aiStatusNote ??
                'Chaves de API ficam apenas no servidor (services/api/.env), nunca no aplicativo. Sem provedor ou offline, o modo local analisa transcrições e metadados de forma transparente.'}
            </Text>
          )}
        </View>
      </Section>

      <Section title="ATUALIZAÇÕES">
        <UpdatesSection />
        <LinkRow
          label="Verificar atualização no GitHub"
          value={`v${CURRENT_APP_VERSION}`}
          onPress={() => {
            showToast('Verificando GitHub Releases…');
            void checkLatestRelease().then((res) => {
              if (res.status === 'update_available' && res.release) {
                Alert.alert(
                  `Nova versão ${res.release.tagName}`,
                  res.release.notes.slice(0, 260),
                  [
                    { text: 'Depois', style: 'cancel' },
                    {
                      text: 'Baixar e instalar',
                      onPress: () => {
                        void downloadAndInstallApk(res.release!).then((r) => showToast(r.message));
                      },
                    },
                  ],
                );
              } else {
                showToast(res.message ?? `Você já está na v${CURRENT_APP_VERSION}.`);
              }
            });
          }}
        />
        <Text variant="caption" color={colors.textMuted} style={{ paddingVertical: 8 }}>
          Repositório: {GITHUB_REPO} · Atualizações automáticas ao abrir o app.
        </Text>
      </Section>

      <Section title="SOBRE">
        <View style={{ gap: 6, paddingVertical: 8 }}>
          <Text variant="small">MIND {CURRENT_APP_VERSION}</Text>
          <Text variant="caption" color={colors.textMuted}>Menos distrações. Mais conhecimento. Mais ação.</Text>
          <Text variant="caption" color={colors.textMuted}>
            Conteúdo de demonstração. O MIND não substitui orientação médica, psicológica, jurídica ou financeira.
          </Text>
        </View>
      </Section>

      <Sheet visible={sheet !== null} onClose={() => setSheet(null)} title={sheet === 'favorites' ? 'Categorias favoritas' : 'Categorias ocultas'}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 20 }}>
          {CATEGORIES.map((category) => {
            const selected = sheet === 'favorites'
              ? preferences.favoriteCategoryIds.includes(category.id)
              : preferences.hiddenCategoryIds.includes(category.id);
            return (
              <Chip
                key={category.id}
                label={category.label}
                selected={selected}
                onPress={() => (sheet === 'favorites' ? toggleFavorite(category.id) : toggleHidden(category.id))}
              />
            );
          })}
        </View>
      </Sheet>
    </Screen>
  );
}
