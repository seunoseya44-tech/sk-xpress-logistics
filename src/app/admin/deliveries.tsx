import { router } from 'expo-router';
import { useState } from 'react';

import { Badge, Choice, EmptyState, Field, ListRow, Loading, Screen } from '@/components/ui';
import { dateTime, naira } from '@/lib/format';
import { deliveryStatus } from '@/lib/status';
import { supabase } from '@/lib/supabase';
import type { Delivery, DeliveryStatus } from '@/lib/types';
import { useQuery } from '@/lib/use-query';

type Filter = 'open' | DeliveryStatus | 'all';

export default function AdminDeliveries() {
  const [filter, setFilter] = useState<Filter>('open');
  const [search, setSearch] = useState('');

  const { data, loading, refreshing, refresh } = useQuery(async () => {
    let q = supabase.from('deliveries').select('*').order('created_at', { ascending: false }).limit(200);
    if (filter === 'open') q = q.in('status', ['pending', 'assigned', 'picked_up', 'in_transit']);
    else if (filter !== 'all') q = q.eq('status', filter);
    const res = await q;
    return { data: (res.data as Delivery[]) ?? [], error: res.error };
  }, [filter]);

  const term = search.trim().toLowerCase();
  const rows = (data ?? []).filter(
    (d) =>
      !term ||
      d.tracking_code.toLowerCase().includes(term) ||
      d.recipient_name.toLowerCase().includes(term) ||
      d.pickup_contact_name.toLowerCase().includes(term) ||
      d.recipient_phone.includes(term) ||
      d.pickup_phone.includes(term),
  );

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      <Field label="Search" placeholder="Tracking code, name or phone" value={search} onChangeText={setSearch} />
      <Choice<Filter>
        options={[
          { value: 'open', label: 'Open' },
          { value: 'pending', label: 'Awaiting rider' },
          { value: 'delivered', label: 'Delivered' },
          { value: 'cancelled', label: 'Cancelled' },
          { value: 'all', label: 'All' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {loading ? (
        <Loading />
      ) : rows.length ? (
        rows.map((d) => (
          <ListRow
            key={d.id}
            icon="cube-outline"
            title={`${d.tracking_code} · ${naira(d.price)}`}
            subtitle={`${d.pickup_contact_name} → ${d.recipient_name} · ${dateTime(d.created_at)}${d.payment_status === 'unpaid' ? ' · unpaid' : ''}`}
            right={<Badge {...deliveryStatus[d.status]} />}
            onPress={() => router.push(`/admin/delivery/${d.id}`)}
          />
        ))
      ) : (
        <EmptyState icon="cube-outline" title="No deliveries here" />
      )}
    </Screen>
  );
}
