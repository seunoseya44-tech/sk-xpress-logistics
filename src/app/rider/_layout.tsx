import { Stack } from 'expo-router';

import { RoleGuard } from '@/components/role-guard';
import { useAuth } from '@/lib/auth';
import { RiderLocationProvider } from '@/lib/rider-location';
import { colors } from '@/theme';

function RiderStack() {
  const { profile } = useAuth();
  return (
    <RiderLocationProvider riderId={profile!.id}>
      <Stack
        screenOptions={{
          headerTintColor: colors.navy,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="job/[id]" options={{ title: 'Job' }} />
      </Stack>
    </RiderLocationProvider>
  );
}

export default function RiderLayout() {
  return (
    <RoleGuard allow={['rider']}>
      <RiderStack />
    </RoleGuard>
  );
}
