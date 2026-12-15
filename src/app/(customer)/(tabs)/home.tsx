import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, Banner, Card, IconBubble, Logo, Row, Screen, SectionTitle, T, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { isOverdue, naira } from '@/lib/format';
import { deliveryStatus } from '@/lib/status';
import { supabase } from '@/lib/supabase';
import type { Delivery, Due, PlanType } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, radius, shadow, space } from '@/theme';

type HomeData = { planTypes: PlanType[]; openDues: Due[]; active: Delivery[] };

export default function Home() {
  const { profile } = useAuth();

  const { data, refreshing, refresh } = useQuery<HomeData>(async () => {
    const [plans, dues, deliveries] = await Promise.all([
      supabase.from('bike_plans').select('plan_type').eq('status', 'active'),
      supabase.from('dues').select('*').in('status', ['unpaid', 'partial']).order('due_date'),
      supabase
        .from('deliveries')
        .select('*')
        .not('status', 'in', '(delivered,cancelled)')
        .order('created_at', { ascending: false })
        .limit(3),
    ]);
    return {
      data: {
        planTypes: [...new Set((plans.data ?? []).map((p) => p.plan_type as PlanType))],
        openDues: (dues.data as Due[]) ?? [],
        active: (deliveries.data as Delivery[]) ?? [],
      },
      error: plans.error ?? dues.error ?? deliveries.error,
    };
  });

  const firstName = profile?.full_name.split(' ')[0] || 'there';
  const owed = (data?.openDues ?? []).reduce((sum, d) => sum + Number(d.amount) - Number(d.amount_paid), 0);
  const overdue = (data?.openDues ?? []).filter((d) => isOverdue(d.due_date, d.status)).length;

  const tiles: { title: string; subtitle: string; icon: IconName; href: Href; show: boolean }[] = [
    { title: 'Book delivery', subtitle: 'Send a parcel today', icon: 'cube-outline', href: '/book', show: true },
    { title: 'Purchase bike', subtitle: 'Browse our bikes', icon: 'bicycle-outline', href: '/bikes', show: true },
    {
      title: 'Pay remittance',
      subtitle: 'Weekly bike payment',
      icon: 'calendar-outline',
      href: '/plan/remittance',
      show: !!data?.planTypes.includes('remittance'),
    },
    {
      title: 'Pay hire purchase',
      subtitle: 'Own your bike',
      icon: 'wallet-outline',
      href: '/plan/hire_purchase',
      show: !!data?.planTypes.includes('hire_purchase'),
    },
  ];

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Logo size="sm" />
        <Pressable onPress={() => router.push('/track')} accessibilityLabel="Track a parcel" hitSlop={10}>
          <Ionicons name="search" size={22} color={colors.navy} />
        </Pressable>
      </Row>

      <View style={{ gap: 4 }}>
        <T variant="display">Hello, {firstName}</T>
        <T color={colors.textMuted}>What would you like to do today?</T>
      </View>

      {owed > 0 ? (
        <Card style={{ backgroundColor: colors.navy, borderColor: colors.navy }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ gap: 4 }}>
              <T variant="label" color="#B9C4D6">
                {overdue > 0 ? `${overdue} overdue payment${overdue > 1 ? 's' : ''}` : 'Due this period'}
              </T>
              <T variant="title" color={colors.white}>
                {naira(owed)}
              </T>
            </View>
            <Pressable
              onPress={() => router.push(data?.planTypes.includes('hire_purchase') && !data?.planTypes.includes('remittance') ? '/plan/hire_purchase' : '/plan/remittance')}
              style={styles.payNow}>
              <T variant="label" color={colors.white}>
                Pay now
              </T>
            </Pressable>
          </Row>
        </Card>
      ) : null}

      <View style={styles.grid}>
        {tiles
          .filter((t) => t.show)
          .map((t) => (
            <Pressable key={t.title} onPress={() => router.push(t.href)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}>
              <IconBubble name={t.icon} size={48} />
              <View style={{ gap: 2 }}>
                <T variant="heading">{t.title}</T>
                <T variant="caption" color={colors.textMuted}>
                  {t.subtitle}
                </T>
              </View>
            </Pressable>
          ))}
      </View>

      {data && data.planTypes.length === 0 ? (
        <Banner tone="info" message="Riding an SK Xpress bike? Ask our office to link your remittance or hire purchase plan to this phone number." />
      ) : null}

      {data?.active.length ? (
        <>
          <SectionTitle title="Active deliveries" />
          {data.active.map((d) => (
            <Card key={d.id} onPress={() => router.push(`/delivery/${d.id}`)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="heading">{d.tracking_code}</T>
                <Badge {...deliveryStatus[d.status]} />
              </Row>
              <T variant="caption" color={colors.textMuted} numberOfLines={1} style={{ marginTop: 6 }}>
                To {d.recipient_name} · {d.dropoff_address}
              </T>
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 140,
    justifyContent: 'space-between',
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow,
  },
  payNow: { backgroundColor: colors.primary, paddingHorizontal: space.lg, paddingVertical: 10, borderRadius: radius.pill },
});
