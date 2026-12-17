import { Tabs } from 'expo-router';
import { MindTabBar } from '@/components/navigation/MindTabBar';
import { MusicProvider } from '@/components/music/MusicProvider';

export default function TabsLayout() {
  return (
    <MusicProvider>
      <Tabs
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: '#000' } }}
        tabBar={(props) => <MindTabBar {...props} />}
      >
        <Tabs.Screen name="index" options={{ title: 'Início' }} />
        <Tabs.Screen name="explore" options={{ title: 'Explorar' }} />
        <Tabs.Screen name="library" options={{ title: 'Biblioteca' }} />
        <Tabs.Screen name="music" options={{ title: 'Música' }} />
        <Tabs.Screen name="progress" options={{ title: 'Progresso' }} />
      </Tabs>
    </MusicProvider>
  );
}
