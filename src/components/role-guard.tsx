import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useAuth } from '@/lib/auth';
import type { Role } from '@/lib/types';

import { Loading, Screen } from './ui';

/**
 * Client-side guard for a route group. Real protection is enforced by
 * Postgres row level security; this just keeps users on the right screens.
 */
export function RoleGuard({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { session, profile, loading } = useAuth();
  if (loading || (session && !profile)) {
    return (
      <Screen scroll={false}>
        <Loading />
      </Screen>
    );
  }
  if (!session) return <Redirect href="/sign-in" />;
  if (!profile || !allow.includes(profile.role)) return <Redirect href="/" />;
  return <>{children}</>;
}
