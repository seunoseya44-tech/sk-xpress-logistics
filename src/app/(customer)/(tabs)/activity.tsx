import { router } from 'expo-router';
import { useState } from 'react';

import { Badge, Choice, EmptyState, ListRow, Loading, Screen, T } from '@/components/ui';
import { dateTime, naira } from '@/lib/format';
import { bikeOrderStatus, deliveryStatus } from '@/lib/status';
import { supabase } from '@/lib/supabase';
import type { BikeOrder, Delivery, Payment } from '@/lib/types';
import { useQuery } from '@/lib/use-query';

type Tab = 'deliveries' | 'orders' | 'payments';

const purposeLabel = { delivery: 'Delivery', bike_order: 'Bike purchase', due: 'Bike plan payment' } as const;

export default function Activity() {
  const [tab, setTab] = useState<Tab>('deliveries');

  const { data, loading, refreshing, refresh } = useQuery(async () => {
    const [d, o, p] = await Promise.all([
      supabase.from('deliveries').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('bike_orders').select('*, bikes(name)').order('created_at', { ascending: false }).limit(50),
      supabase.from('payments').select('*').eq('status', 'success').order('paid_at', { ascending: false }).limit(50),
    ]);
    return {
      data: {
        deliveries: (d.data as Delivery[]) ?? [],
        orders: (o.data as BikeOrder[]) ?? [],
        payments: (p.data as Payment[]) ?? [],
      },
      error: d.error ?? o.error ?? p.error,
    };
  });

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <T variant="display">Activity</T>
      <Choice<Tab>
        options={[
          { value: 'deliveries', label: 'Deliveries' },
          { value: 'orders', label: 'Bike orders' },
          { value: 'payments', label: 'Payments' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {loading ? <Loading /> : null}

      {tab === 'deliveries' &&
        (data?.deliveries.length ? (
          data.deliveries.map((d) => (
            <ListRow
              key={d.id}
              icon="cube-outline"
              title={d.tracking_code}
              subtitle={`To ${d.recipient_name} · ${dateTime(d.created_at)}`}
              right={<Badge {...deliveryStatus[d.status]} />}
              onPress={() => router.push(`/delivery/${d.id}`)}
            />
          ))
        ) : !loading ? (
          <EmptyState icon="cube-outline" title="No deliveries yet" message="Deliveries you book will show here." />
        ) : null)}

      {tab === 'orders' &&
        (data?.orders.length ? (
          data.orders.map((o) => (
            <ListRow
              key={o.id}
              icon="bicycle-outline"
              title={o.bikes?.name ?? 'Bike'}
              subtitle={`${naira(o.amount)} · ${dateTime(o.created_at)}`}
              right={<Badge {...bikeOrderStatus[o.status]} />}
            />
          ))
        ) : !loading ? (
          <EmptyState icon="bicycle-outline" title="No bike orders" message="Bikes you purchase will show here." />
        ) : null)}

      {tab === 'payments' &&
        (data?.payments.length ? (
          data.payments.map((p) => (
            <ListRow
              key={p.id}
              icon="checkmark-circle-outline"
              title={naira(p.amount)}
              subtitle={`${purposeLabel[p.purpose]} · ${dateTime(p.paid_at)}`}
              right={<Badge label={p.channel ?? 'paid'} tone="success" />}
            />
          ))
        ) : !loading ? (
          <EmptyState icon="card-outline" title="No payments yet" message="Your receipts will show here." />
        ) : null)}
    </Screen>
  );
}
