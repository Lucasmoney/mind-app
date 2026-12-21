import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { colors } from '@/design/tokens';
import { ToastHost } from '@/components/ui/ToastHost';
import { UpdateHost } from '@/components/ui/UpdateHost';
import { useSessionStore } from '@/state/session';
import { useLibraryStore } from '@/state/library';
import { useContentStore } from '@/state/content';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_300Light: require('../../assets/fonts/Inter-Light.ttf'),
    Inter_400Regular: require('../../assets/fonts/Inter-Regular.ttf'),
    Inter_500Medium: require('../../assets/fonts/Inter-Medium.ttf'),
    Inter_600SemiBold: require('../../assets/fonts/Inter-SemiBold.ttf'),
  });

  useEffect(() => {
    void useSessionStore.getState().restore();
    const library = useLibraryStore.getState();
    const keep = new Set<string>();
    library.savedVideos.forEach((entry) => keep.add(entry.videoId));
    Object.keys(library.progress).forEach((id) => keep.add(id));
    library.notes.forEach((note) => note.videoId && keep.add(note.videoId));
    library.summaries.forEach((summary) => keep.add(summary.videoId));
    library.mindmaps.forEach((map) => map.videoId && keep.add(map.videoId));
    library.concepts.forEach((concept) => concept.videoIds.forEach((id) => keep.add(id)));
    useContentStore.getState().prune([...keep]);
  }, []);

  useEffect(() => {
    if (loaded || error) {
      void SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return <View style={{ flex: 1, backgroundColor: colors.black }} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.black },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="search" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="player/[id]" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="ai/[videoId]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="mindmap/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="profile" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="missions" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="shop" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="concept/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="collection/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="note/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="quiz/[videoId]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="channel/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="compare" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="google" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="youtube-connect" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="my-channels" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="character" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="evolution" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="applications" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="inventory" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="pets" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="analytics" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="knowledge/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="stats/[metric]" options={{ animation: 'slide_from_right' }} />
      </Stack>
      <ToastHost />
      <UpdateHost />
    </SafeAreaProvider>
  );
}
