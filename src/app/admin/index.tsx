import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, IconBubble, Logo, Row, Screen, SectionTitle, T, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { openGuide } from '@/lib/links';
import { naira } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@/lib/use-query';
import { colors, radius, shadow, space } from '@/theme';

type Stats = {
  awaitingRider: number;
  inProgress: number;
  ordersToProcess: number;
  overdueDues: number;
  overdueAmount: number;
  collectedThisWeek: number;
};

export default function AdminDashboard() {
  const { profile, signOut } = useAuth();

  const { data, refreshing, refresh } = useQuery<Stats>(async () => {
    const today = new Date().toISOString().slice(0, 10);
    const monday = new Date();
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    monday.setHours(0, 0, 0, 0);

    const [pending, moving, orders, overdue, paid] = await Promise.all([
      supabase.from('deliveries').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('deliveries').select('id', { count: 'exact', head: true }).in('status', ['assigned', 'picked_up', 'in_transit']),
      supabase.from('bike_orders').select('id', { count: 'exact', head: true }).in('status', ['paid', 'processing']),
      supabase.from('dues').select('amount, amount_paid').in('status', ['unpaid', 'partial']).lt('due_date', today),
      supabase.from('payments').select('amount').eq('status', 'success').gte('paid_at', monday.toISOString()),
    ]);
    return {
      data: {
        awaitingRider: pending.count ?? 0,
        inProgress: moving.count ?? 0,
        ordersToProcess: orders.count ?? 0,
        overdueDues: overdue.data?.length ?? 0,
        overdueAmount: (overdue.data ?? []).reduce((s, d) => s + Number(d.amount) - Number(d.amount_paid), 0),
        collectedThisWeek: (paid.data ?? []).reduce((s, p) => s + Number(p.amount), 0),
      },
      error: pending.error ?? moving.error ?? orders.error ?? overdue.error ?? paid.error,
    };
  });

  const stats: { label: string; value: string; tone: string }[] = [
    { label: 'Awaiting rider', value: String(data?.awaitingRider ?? '–'), tone: colors.warning },
    { label: 'In progress', value: String(data?.inProgress ?? '–'), tone: colors.info },
    { label: 'Collected this week', value: data ? naira(data.collectedThisWeek) : '–', tone: colors.success },
    { label: `Overdue dues (${data?.overdueDues ?? 0})`, value: data ? naira(data.overdueAmount) : '–', tone: colors.danger },
  ];

  const sections: { title: string; subtitle: string; icon: IconName; href: Href; badge?: number }[] = [
    { title: 'Deliveries', subtitle: 'Assign riders, track jobs', icon: 'cube-outline', href: '/admin/deliveries', badge: data?.awaitingRider },
    { title: 'Bike plans', subtitle: 'Remittance & hire purchase', icon: 'wallet-outline', href: '/admin/plans', badge: data?.overdueDues },
    { title: 'Bike orders', subtitle: 'Outright purchases', icon: 'bag-handle-outline', href: '/admin/bike-orders', badge: data?.ordersToProcess },
    { title: 'Bike catalogue', subtitle: 'Bikes for sale', icon: 'bicycle-outline', href: '/admin/bikes' },
    { title: 'Users', subtitle: 'Customers, riders, admins', icon: 'people-outline', href: '/admin/users' },
    { title: 'Pricing & settings', subtitle: 'Zones, rates, contacts', icon: 'settings-outline', href: '/admin/pricing' },
  ];

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Logo size="sm" />
        <Row style={{ gap: 4 }}>
          <Button title="Password" size="sm" variant="ghost" icon="key-outline" onPress={() => router.push('/change-password')} />
          <Button title="Sign out" size="sm" variant="ghost" icon="log-out-outline" onPress={signOut} />
        </Row>
      </Row>
      <View style={{ gap: 4 }}>
        <T variant="display">Dashboard</T>
        <T color={colors.textMuted}>Welcome back, {profile?.full_name.split(' ')[0]}.</T>
      </View>

      <View style={styles.grid}>
        {stats.map((s) => (
          <View key={s.label} style={[styles.stat, { borderLeftColor: s.tone }]}>
            <T variant="caption" color={colors.textMuted}>
              {s.label}
            </T>
            <T variant="title">{s.value}</T>
          </View>
        ))}
      </View>

      <SectionTitle title="Manage" />
      <View style={styles.grid}>
        {sections.map((s) => (
          <Pressable key={s.title} onPress={() => router.push(s.href)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <IconBubble name={s.icon} />
              {s.badge ? (
                <View style={styles.count}>
                  <T variant="caption" color={colors.white} style={{ fontWeight: '700' }}>
                    {s.badge}
                  </T>
                </View>
              ) : null}
            </Row>
            <View style={{ gap: 2 }}>
              <T variant="heading">{s.title}</T>
              <T variant="caption" color={colors.textMuted}>
                {s.subtitle}
              </T>
            </View>
          </Pressable>
        ))}
      </View>
      <Button title="User guide" variant="secondary" icon="book-outline" onPress={() => openGuide()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 150,
    padding: space.lg,
    gap: 4,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderLeftWidth: 4,
    ...shadow,
  },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    minWidth: 150,
    minHeight: 130,
    padding: space.lg,
    justifyContent: 'space-between',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow,
  },
  count: { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
