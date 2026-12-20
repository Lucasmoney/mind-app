import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Lock } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { IconButton } from '@/components/ui/IconButton';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { Notice } from '@/components/ui/Notice';
import { useSessionStore } from '@/state/session';
import { useProfileStore } from '@/state/profile';
import { isApiConfigured } from '@/services/apiClient';
import { syncAll } from '@/services/syncService';
import { useUiStore } from '@/state/ui';

export default function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const login = useSessionStore((state) => state.login);
  const register = useSessionStore((state) => state.register);
  const loading = useSessionStore((state) => state.loading);
  const error = useSessionStore((state) => state.error);
  const clearError = useSessionStore((state) => state.clearError);
  const completeOnboarding = useProfileStore((state) => state.completeOnboarding);
  const onboarded = useProfileStore((state) => state.onboarded);
  const showToast = useUiStore((state) => state.showToast);

  const canSubmit = email.trim().length > 3 && password.length >= 8 && (mode === 'login' || name.trim().length > 0);

  const submit = async () => {
    if (!canSubmit) return;
    const ok =
      mode === 'login'
        ? await login(email.trim(), password)
        : await register(email.trim(), password, name.trim());
    if (!ok) return;
    const user = useSessionStore.getState().user;
    if (!onboarded) {
      completeOnboarding({
        displayName: user?.displayName ?? name ?? email.split('@')[0] ?? 'Você',
      });
    }
    void syncAll();
    showToast('Sessão iniciada.');
    router.replace('/(tabs)');
  };

  return (
    <Screen keyboard>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton accessibilityLabel="Voltar" icon={<ArrowLeft size={21} color={colors.text} strokeWidth={1.5} />} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textMuted}>Conta</Text>
          <Text variant="small">MIND</Text>
        </View>
      </View>

      <View style={{ marginTop: 18, gap: 8 }}>
        <Text variant="title">Sua conta MIND</Text>
        <Text variant="small" color={colors.textMuted}>
          Uma conta permite que seu progresso exista além deste dispositivo. Seus dados nunca são vendidos.
        </Text>
      </View>

      {!isApiConfigured ? (
        <View style={{ marginTop: 18, gap: 12 }}>
          <Notice
            title="Servidor não configurado"
            body="Este build não tem EXPO_PUBLIC_API_URL. Você pode usar o MIND localmente: perfil, biblioteca e progresso ficam em SQLite neste dispositivo."
            icon={<Lock size={15} color={colors.textMuted} strokeWidth={1.5} />}
          />
          <Button label="Continuar localmente" onPress={() => router.back()} />
        </View>
      ) : (
        <>
          <View style={{ marginTop: 18 }}>
            <Segmented
              options={[
                { id: 'login', label: 'Entrar' },
                { id: 'register', label: 'Criar conta' },
              ]}
              value={mode}
              onChange={(value) => {
                setMode(value);
                clearError();
              }}
            />
          </View>

          <View style={{ marginTop: 18, gap: 14 }}>
            {mode === 'register' ? (
              <Field value={name} onChangeText={setName} placeholder="Seu nome" autoCapitalize="words" maxLength={40} />
            ) : null}
            <Field
              value={email}
              onChangeText={setEmail}
              placeholder="E-mail"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              maxLength={120}
            />
            <Field
              value={password}
              onChangeText={setPassword}
              placeholder="Senha (mínimo 8 caracteres)"
              secureTextEntry
              autoCapitalize="none"
              maxLength={200}
            />
            {error ? (
              <Text variant="caption" color={colors.danger}>{error}</Text>
            ) : null}
            <Button
              label={loading ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
              disabled={!canSubmit || loading}
              onPress={() => void submit()}
            />
          </View>

          <View style={{ marginTop: 22, flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <Lock size={13} color={colors.textMuted} style={{ marginTop: 2 }} />
            <Text variant="caption" color={colors.textMuted} style={{ flex: 1 }}>
              A senha é enviada por HTTPS ao servidor e nunca é guardada no app. O token de sessão fica no SecureStore
              do dispositivo. Chaves de IA e YouTube permanecem no backend.
            </Text>
          </View>
        </>
      )}

      <Pressable onPress={() => router.back()} style={{ marginTop: 20, alignSelf: 'center' }}>
        <Text variant="caption" color={colors.textMuted}>Agora não</Text>
      </Pressable>
    </Screen>
  );
}
