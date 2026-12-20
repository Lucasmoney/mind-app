import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, ExternalLink, Link2, RefreshCw, Shield, Tv } from 'lucide-react-native';
import { colors, radius } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Notice';
import { Loader } from '@/components/ui/Loader';
import { isApiConfigured } from '@/services/apiClient';
import {
  parseYoutubeAuthCallback,
  youtubeService,
  type YoutubeOAuthStatus,
} from '@/services/youtubeService';
import { useSessionStore } from '@/state/session';
import { useUiStore } from '@/state/ui';

export default function YoutubeConnectScreen() {
  const router = useRouter();
  const sessionStatus = useSessionStore((state) => state.status);
  const showToast = useUiStore((state) => state.showToast);

  const [status, setStatus] = useState<YoutubeOAuthStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [exchanging, setExchanging] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [pendingState, setPendingState] = useState<string>('');
  const [callbackInput, setCallbackInput] = useState('');
  const [error, setError] = useState<string>();

  const loadStatus = useCallback(async () => {
    if (!isApiConfigured || sessionStatus !== 'signed_in') return;
    setLoading(true);
    setError(undefined);
    try {
      const next = await youtubeService.getYoutubeOAuthStatus();
      setStatus(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível consultar o status do YouTube.');
    } finally {
      setLoading(false);
    }
  }, [sessionStatus]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const completeExchange = useCallback(
    async (raw: string) => {
      const parsed = parseYoutubeAuthCallback(raw);
      if (parsed.error) {
        setError(`Autorização cancelada ou recusada (${parsed.error}).`);
        return;
      }
      const code = parsed.code;
      const state = parsed.state ?? pendingState;
      if (!code) {
        setError('Informe o código de autorização ou a URL mind://youtube-auth completa.');
        return;
      }
      if (!state) {
        setError('Estado de autorização (state) ausente. Inicie a conexão novamente pelo botão acima.');
        return;
      }

      setExchanging(true);
      setError(undefined);
      try {
        await youtubeService.exchangeYoutubeCode({ code, state });
        setCallbackInput('');
        setPendingState('');
        await loadStatus();
        showToast('Conta do YouTube conectada.');
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Não foi possível validar o código de autorização.');
      } finally {
        setExchanging(false);
      }
    },
    [pendingState, loadStatus, showToast],
  );

  useEffect(() => {
    const handleUrl = (url: string | null | undefined) => {
      if (!url || !url.includes('youtube-auth')) return;
      setCallbackInput(url);
      const parsed = parseYoutubeAuthCallback(url);
      if (parsed.code && (parsed.state || pendingState)) {
        void completeExchange(url);
      } else if (parsed.error) {
        setError(`Autorização cancelada (${parsed.error}).`);
      }
    };

    void Linking.getInitialURL().then(handleUrl).catch(() => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => subscription.remove();
  }, [completeExchange, pendingState]);

  const startConnect = async () => {
    setConnecting(true);
    setError(undefined);
    try {
      const auth = await youtubeService.getYoutubeAuthUrl();
      setPendingState(auth.state);
      await Linking.openURL(auth.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível iniciar a autorização do YouTube.');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    Alert.alert(
      'Desconectar conta do YouTube?',
      'Os tokens de acesso serão removidos e suas inscrições deixarão de ser sincronizadas.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDisconnecting(true);
              setError(undefined);
              try {
                await youtubeService.disconnectYoutube();
                await loadStatus();
                showToast('Conta do YouTube desconectada.');
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : 'Falha ao desconectar.');
              } finally {
                setDisconnecting(false);
              }
            })();
          },
        },
      ],
    );
  };

  const configured = status?.configured ?? false;
  const connected = status?.connected ?? false;

  return (
    <Screen keyboard>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton
          accessibilityLabel="Voltar"
          icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />}
          onPress={() => router.back()}
        />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>Integração</Text>
          <Text variant="small">YouTube OAuth 2.0</Text>
        </View>
        {isApiConfigured && sessionStatus === 'signed_in' ? (
          <IconButton
            accessibilityLabel="Atualizar status"
            icon={<RefreshCw size={17} color={colors.textSecondary} strokeWidth={1.5} />}
            onPress={() => void loadStatus()}
          />
        ) : null}
      </View>

      <View style={{ marginTop: 18, gap: 8 }}>
        <Text variant="title">Conectar minha conta do YouTube</Text>
        <Text variant="small" color={colors.textMuted}>
          A conexão é opcional. Ela permite listar os canais em que você está inscrito e suas playlists no MIND, em
          modo somente leitura.
        </Text>
      </View>

      {!isApiConfigured ? (
        <View style={{ marginTop: 18 }}>
          <Notice
            title="API do MIND não configurada"
            body="Defina EXPO_PUBLIC_API_URL apontando para o backend MIND para conectar uma conta do YouTube."
            icon={<Shield size={15} color={colors.textMuted} strokeWidth={1.5} />}
          />
        </View>
      ) : sessionStatus !== 'signed_in' ? (
        <View style={{ marginTop: 18, gap: 12 }}>
          <Notice
            title="Entre na sua conta MIND primeiro"
            body="O token OAuth fica criptografado no servidor associado à sua sessão."
            icon={<Shield size={15} color={colors.textMuted} strokeWidth={1.5} />}
          />
          <Button label="Entrar ou criar conta" onPress={() => router.push('/auth')} />
        </View>
      ) : (
        <View style={{ marginTop: 18, gap: 16 }}>
          {loading && !status ? <Loader label="Verificando status no servidor…" /> : null}

          {status && !configured ? (
            <View style={{ gap: 10 }}>
              <Notice
                tone="attention"
                title="Credenciais OAuth do YouTube ausentes"
                body={`${status.setupRequired?.hint ?? 'Configure as credenciais OAuth do Google no servidor.'} Variável: ${
                  status.setupRequired?.envVar ?? 'GOOGLE_OAUTH_CLIENT_ID'
                }.`}
                icon={<Shield size={15} color={colors.gold} strokeWidth={1.5} />}
              />
              <Text variant="caption" color={colors.textMuted}>
                Sem credenciais OAuth reais no backend, a conexão não é simulada.
              </Text>
            </View>
          ) : null}

          {connected ? (
            <View style={{ gap: 14 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderWidth: 1,
                  borderColor: colors.line,
                  borderRadius: radius.md,
                  backgroundColor: colors.surface,
                  padding: 14,
                }}
              >
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    backgroundColor: colors.text,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Check size={14} color={colors.black} strokeWidth={2.4} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{status?.email ?? 'Conta do YouTube conectada'}</Text>
                  <Text variant="caption" color={colors.textMuted}>
                    Escopo: {status?.scopes?.join(', ') || status?.scope}
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                <Button
                  label="Abrir Meus canais"
                  size="sm"
                  icon={<Tv size={14} color={colors.black} strokeWidth={1.8} />}
                  onPress={() => router.push('/my-channels')}
                />
                <Button
                  label={disconnecting ? 'Desconectando…' : 'Desconectar'}
                  size="sm"
                  variant="danger"
                  disabled={disconnecting}
                  onPress={handleDisconnect}
                />
              </View>
            </View>
          ) : null}

          {!connected && configured ? (
            <View style={{ gap: 16 }}>
              <Button
                label={connecting ? 'Abrindo navegador…' : 'Conectar minha conta do YouTube'}
                disabled={connecting}
                icon={<Link2 size={15} color={colors.black} strokeWidth={1.8} />}
                onPress={() => void startConnect()}
                fullWidth
              />

              <View style={{ gap: 8 }}>
                <Text variant="micro" color={colors.textMuted}>PERMISSÕES SOLICITADAS</Text>
                {[
                  'Ler suas inscrições do YouTube (youtube.readonly).',
                  'Ler suas playlists do YouTube (somente leitura).',
                  'O MIND nunca publica vídeos, comenta, curte ou altera sua conta.',
                ].map((item) => (
                  <View key={item} style={{ flexDirection: 'row', gap: 8 }}>
                    <Check size={13} color={colors.textSecondary} style={{ marginTop: 2 }} />
                    <Text variant="caption" color={colors.textMuted} style={{ flex: 1 }}>
                      {item}
                    </Text>
                  </View>
                ))}
              </View>

              <View
                style={{
                  borderWidth: 1,
                  borderColor: colors.line,
                  borderRadius: radius.md,
                  backgroundColor: colors.surface,
                  padding: 14,
                  gap: 10,
                }}
              >
                <Text variant="micro" color={colors.textMuted}>CONFIRMAÇÃO MANUAL (OPCIONAL)</Text>
                <Text variant="caption" color={colors.textMuted}>
                  Se o navegador não voltar automaticamente para o app, cole o código ou a URL de retorno
                  (mind://youtube-auth?code=...).
                </Text>
                <Field
                  value={callbackInput}
                  onChangeText={setCallbackInput}
                  placeholder="mind://youtube-auth?code=...&state=..."
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Button
                  label={exchanging ? 'Validando…' : 'Confirmar conexão'}
                  size="sm"
                  variant="secondary"
                  disabled={!callbackInput.trim() || exchanging}
                  icon={<ExternalLink size={13} color={colors.text} strokeWidth={1.5} />}
                  onPress={() => void completeExchange(callbackInput)}
                />
              </View>
            </View>
          ) : null}

          {error ? <Notice title="Não foi possível concluir" body={error} /> : null}
        </View>
      )}
    </Screen>
  );
}
