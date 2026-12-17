import { useEffect } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, ExternalLink, Link2, Play, Shield } from 'lucide-react-native';
import { colors, radius } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Loader } from '@/components/ui/Loader';
import { Avatar } from '@/components/ui/Avatar';
import { useGoogleStore } from '@/state/google';

export default function GoogleScreen() {
  const router = useRouter();
  const status = useGoogleStore((state) => state.status);
  const loading = useGoogleStore((state) => state.loading);
  const connecting = useGoogleStore((state) => state.connecting);
  const error = useGoogleStore((state) => state.error);
  const subscriptions = useGoogleStore((state) => state.subscriptions);
  const playlists = useGoogleStore((state) => state.playlists);
  const refreshStatus = useGoogleStore((state) => state.refreshStatus);
  const connect = useGoogleStore((state) => state.connect);
  const loadSubscriptions = useGoogleStore((state) => state.loadSubscriptions);
  const loadPlaylists = useGoogleStore((state) => state.loadPlaylists);
  const disconnect = useGoogleStore((state) => state.disconnect);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (status?.connected && subscriptions.length === 0) void loadSubscriptions();
  }, [status?.connected, subscriptions.length, loadSubscriptions]);

  const configured = status?.configured ?? false;
  const connected = status?.connected ?? false;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>Conta</Text>
          <Text variant="small">Google / YouTube</Text>
        </View>
        <Play size={18} color={colors.textMuted} strokeWidth={1.5} />
      </View>

      <View style={{ marginTop: 18, gap: 8 }}>
        <Text variant="title">Meus canais</Text>
        <Text variant="small" color={colors.textMuted}>
          Conectar uma conta é opcional. A busca pública continua funcionando sem ela. O MIND nunca vê sua senha do
          Google: você autoriza no navegador oficial e o token fica no servidor.
        </Text>
      </View>

      {loading && !status ? <Loader label="Verificando conexão…" /> : null}

      {status && !configured ? (
        <View style={{ marginTop: 18, gap: 10 }}>
          <Notice
            title="Integração Google não configurada"
            body={`${status.setupRequired?.hint ?? 'Configure as credenciais OAuth no servidor.'} Variável: ${
              status.setupRequired?.envVar ?? 'GOOGLE_OAUTH_CLIENT_ID'
            }.`}
            icon={<Shield size={15} color={colors.textMuted} strokeWidth={1.5} />}
          />
          <Text variant="caption" color={colors.textMuted}>
            Passo a passo em docs/INTEGRATION_SETUP.md. Sem credenciais reais, nada é simulado.
          </Text>
        </View>
      ) : null}

      {connected ? (
        <View style={{ marginTop: 18, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 12 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' }}>
              <Check size={13} color={colors.black} strokeWidth={2.4} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="small">{status?.email ?? 'Conta Google conectada'}</Text>
              <Text variant="caption" color={colors.textMuted}>Acesso somente leitura a inscrições e playlists.</Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button label="Atualizar canais" size="sm" variant="secondary" onPress={() => void loadSubscriptions()} />
            <Button label="Importar playlists" size="sm" variant="secondary" onPress={() => void loadPlaylists()} />
            <Button
              label="Desconectar"
              size="sm"
              variant="danger"
              onPress={() =>
                Alert.alert('Desconectar conta Google?', 'Os canais e playlists importados deixam de ser atualizados.', [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Desconectar', style: 'destructive', onPress: () => void disconnect() },
                ])
              }
            />
          </View>

          <View style={{ marginTop: 8 }}>
            <Text variant="micro" color={colors.textMuted}>CANAIS QUE VOCÊ ACOMPANHA</Text>
            {subscriptions.length === 0 ? (
              <Text variant="caption" color={colors.textMuted} style={{ marginTop: 8 }}>
                Nenhum canal inscrito retornado (ou a conta não tem inscrições públicas).
              </Text>
            ) : (
              subscriptions.map((channel) => (
                <Pressable
                  key={channel.channelId}
                  onPress={() => router.push({ pathname: '/channel/[id]', params: { id: channel.channelId } })}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.line,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Avatar name={channel.title} size={36} {...(channel.thumbnailUrl ? { uri: channel.thumbnailUrl } : {})} />
                  <View style={{ flex: 1 }}>
                    <Text variant="small">{channel.title}</Text>
                    <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
                      {channel.subscriberCount !== undefined ? `${channel.subscriberCount} inscritos` : channel.description ?? 'Canal do YouTube'}
                    </Text>
                  </View>
                  <ExternalLink size={13} color={colors.textMuted} />
                </Pressable>
              ))
            )}
          </View>

          {playlists.length > 0 ? (
            <View style={{ marginTop: 8 }}>
              <Text variant="micro" color={colors.textMuted}>PLAYLISTS IMPORTADAS</Text>
              {playlists.map((playlist) => (
                <View key={playlist.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.line }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="small">{playlist.title}</Text>
                    <Text variant="caption" color={colors.textMuted}>{playlist.itemCount} itens</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {!connected && configured ? (
        <View style={{ marginTop: 18, gap: 12 }}>
          <Button
            label={connecting ? 'Abrindo autorização…' : 'Conectar minha conta do YouTube'}
            disabled={connecting}
            icon={<Link2 size={15} color={colors.black} strokeWidth={1.8} />}
            onPress={() => void connect()}
          />
          <View style={{ gap: 8 }}>
            <Text variant="micro" color={colors.textMuted}>O QUE SERÁ AUTORIZADO</Text>
            {[
              'Ler seu nome e e-mail públicos da conta Google.',
              'Ler seus canais inscritos (somente leitura).',
              'Ler suas playlists do YouTube (somente leitura).',
            ].map((item) => (
              <View key={item} style={{ flexDirection: 'row', gap: 8 }}>
                <Check size={13} color={colors.textSecondary} style={{ marginTop: 2 }} />
                <Text variant="caption" color={colors.textMuted} style={{ flex: 1 }}>{item}</Text>
              </View>
            ))}
            <Text variant="caption" color={colors.textMuted}>
              Escopo mínimo: youtube.readonly + perfil. O MIND não publica, não comenta, não curte e não altera nada no
              YouTube.
            </Text>
          </View>
          <Notice
            title="Só funciona com credenciais reais"
            body="Esta tela chama o backend. Se o fluxo OAuth ainda não estiver configurado no Google Cloud, o servidor responde com uma mensagem explícita em vez de fingir que conectou."
          />
        </View>
      ) : null}

      {error ? (
        <View style={{ marginTop: 14 }}>
          <Notice title="Não foi possível concluir" body={error} />
        </View>
      ) : null}
    </Screen>
  );
}
