import { useState } from 'react';
import { View } from 'react-native';
import * as Updates from 'expo-updates';
import { RefreshCw } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';

/**
 * Real OTA update controls (expo-updates).
 *
 * In Expo Go or a development build, updates are disabled by design and the
 * section says so. In a release build configured with EAS Update, it shows the
 * running update and lets the person check, download and restart.
 */
export function UpdatesSection() {
  const { currentlyRunning, isUpdatePending, isChecking, isDownloading, checkError, downloadError } =
    Updates.useUpdates();
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (!Updates.isEnabled) {
    return (
      <Notice
        title="Atualizações OTA indisponíveis neste build"
        body="No Expo Go e em builds de desenvolvimento o expo-updates fica desligado. Em um APK de produção configurado com EAS Update, o app baixa a atualização ao abrir e aplica na próxima inicialização."
      />
    );
  }

  const check = async () => {
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        setMessage('Você já está na versão mais recente publicada.');
        return;
      }
      const fetched = await Updates.fetchUpdateAsync();
      setMessage(
        fetched.isNew
          ? 'Atualização baixada. Reinicie para aplicar.'
          : 'Nenhuma atualização nova para aplicar.',
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível verificar a atualização.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 10, paddingVertical: 8 }}>
      <View style={{ gap: 3 }}>
        <Text variant="small">
          {currentlyRunning.isEmbeddedLaunch ? 'Versão embutida no APK' : 'Atualização OTA em execução'}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          Canal: {currentlyRunning.channel ?? '—'} · Runtime: {currentlyRunning.runtimeVersion ?? '—'}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          Update: {currentlyRunning.updateId ? currentlyRunning.updateId.slice(0, 8) : 'embutido'}
          {currentlyRunning.createdAt ? ` · ${currentlyRunning.createdAt.toLocaleDateString('pt-BR')}` : ''}
        </Text>
      </View>

      <Button
        label={busy || isChecking || isDownloading ? 'Verificando…' : 'Verificar atualização'}
        variant="secondary"
        size="sm"
        disabled={busy || isChecking || isDownloading}
        icon={<RefreshCw size={13} color={colors.text} strokeWidth={1.5} />}
        onPress={() => void check()}
      />

      {isUpdatePending ? (
        <Button label="Reiniciar e aplicar" size="sm" onPress={() => void Updates.reloadAsync()} />
      ) : null}

      {message ? (
        <Text variant="caption" color={colors.textMuted}>{message}</Text>
      ) : null}
      {checkError ? (
        <Text variant="caption" color={colors.danger}>{checkError.message}</Text>
      ) : null}
      {downloadError ? (
        <Text variant="caption" color={colors.danger}>{downloadError.message}</Text>
      ) : null}
    </View>
  );
}
