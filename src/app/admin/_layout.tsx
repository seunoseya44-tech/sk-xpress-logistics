import { Stack } from 'expo-router';

import { RoleGuard } from '@/components/role-guard';
import { colors } from '@/theme';

export default function AdminLayout() {
  return (
    <RoleGuard allow={['admin']}>
      <Stack
        screenOptions={{
          headerTintColor: colors.navy,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerBackButtonDisplayMode: 'minimal',
          title: 'SK Xpress Admin',
        }}>
        <Stack.Screen name="index" options={{ headerShown: false, title: 'Dashboard' }} />
        <Stack.Screen name="deliveries" options={{ title: 'Deliveries' }} />
        <Stack.Screen name="delivery/[id]" options={{ title: 'Delivery' }} />
        <Stack.Screen name="bike-orders" options={{ title: 'Bike orders' }} />
        <Stack.Screen name="plans/index" options={{ title: 'Bike plans' }} />
        <Stack.Screen name="plans/new" options={{ title: 'New bike plan' }} />
        <Stack.Screen name="plans/[id]" options={{ title: 'Bike plan' }} />
        <Stack.Screen name="users" options={{ title: 'Users' }} />
        <Stack.Screen name="bikes" options={{ title: 'Bike catalogue' }} />
        <Stack.Screen name="pricing" options={{ title: 'Pricing & settings' }} />
      </Stack>
    </RoleGuard>
  );
}
