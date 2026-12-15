import { Stack } from 'expo-router';

import { RoleGuard } from '@/components/role-guard';
import { colors } from '@/theme';

export default function CustomerLayout() {
  return (
    <RoleGuard allow={['customer']}>
      <Stack
        screenOptions={{
          headerTintColor: colors.navy,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="book" options={{ title: 'Book a delivery' }} />
        <Stack.Screen name="delivery/[id]" options={{ title: 'Delivery' }} />
        <Stack.Screen name="bikes/index" options={{ title: 'Purchase a bike' }} />
        <Stack.Screen name="bikes/[id]" options={{ title: 'Bike details' }} />
        <Stack.Screen name="plan/[type]" options={{ title: 'Payments' }} />
      </Stack>
    </RoleGuard>
  );
}
