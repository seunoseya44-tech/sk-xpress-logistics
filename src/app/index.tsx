import { Redirect } from 'expo-router';

import { Loading, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';

/** Sends each user to the part of the app that matches their role. */
export default function Index() {
  const { session, profile, loading } = useAuth();

  if (loading || (session && !profile)) {
    return (
      <Screen scroll={false}>
        <Loading />
      </Screen>
    );
  }
  if (!session) return <Redirect href="/sign-in" />;
  if (profile?.role === 'admin') return <Redirect href="/admin" />;
  if (profile?.role === 'rider') return <Redirect href="/rider" />;
  return <Redirect href="/home" />;
}
