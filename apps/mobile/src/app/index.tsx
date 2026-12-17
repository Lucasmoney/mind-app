import { Redirect } from 'expo-router';
import { useProfileStore } from '@/state/profile';

export default function Index() {
  const onboarded = useProfileStore((state) => state.onboarded);
  return <Redirect href={onboarded ? '/(tabs)' : '/onboarding'} />;
}
