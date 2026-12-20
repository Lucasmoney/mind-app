import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { colors } from '@/design/tokens';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import {
  CURRENT_APP_VERSION,
  checkLatestRelease,
  downloadAndInstallApk,
  type AppReleaseInfo,
} from '@/services/githubUpdater';
import { useUiStore } from '@/state/ui';

/**
 * Silent once-per-launch GitHub Releases update checker.
 * Shows a minimal Quiet Interface sheet only when a newer APK is published.
 */
export function UpdateHost() {
  const [release, setRelease] = useState<AppReleaseInfo | null>(null);
  const [visible, setVisible] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const showToast = useUiStore((s) => s.showToast);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      void checkLatestRelease().then((res) => {
        if (!active) return;
        if (res.status === 'update_available' && res.release) {
          setRelease(res.release);
          setVisible(true);
        }
      });
    }, 3500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  if (!release) return null;

  const handleInstall = async () => {
    if (downloading) return;
    setDownloading(true);
    setProgress(0);
    const result = await downloadAndInstallApk(release, (p) => setProgress(p));
    setDownloading(false);
    showToast(result.message);
    if (result.ok) setVisible(false);
  };

  return (
    <Sheet visible={visible} onClose={() => (!downloading ? setVisible(false) : undefined)} title={`Nova versão ${release.tagName}`}>
      <View style={{ gap: 12 }}>
        <Text variant="small" color={colors.textSecondary}>
          Versão instalada: v{CURRENT_APP_VERSION} → Nova versão: v{release.cleanVersion}
        </Text>
        <Text variant="caption" color={colors.textMuted} numberOfLines={6}>
          {release.notes}
        </Text>
        {downloading ? (
          <View style={{ gap: 6 }}>
            <ProgressBar progress={progress} />
            <Text variant="caption" color={colors.textMuted}>
              Baixando atualização… {Math.round(progress * 100)}%
            </Text>
          </View>
        ) : null}
        <Button
          label={downloading ? 'Baixando APK…' : 'Atualizar agora'}
          fullWidth
          disabled={downloading}
          onPress={() => void handleInstall()}
        />
        {!downloading ? (
          <Button label="Mais tarde" variant="ghost" fullWidth onPress={() => setVisible(false)} />
        ) : null}
      </View>
    </Sheet>
  );
}
