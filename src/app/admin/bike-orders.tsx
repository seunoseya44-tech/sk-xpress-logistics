import { useState } from 'react';
import { View } from 'react-native';

import { Badge, Banner, Button, Card, Choice, EmptyState, Loading, Row, Screen, Stack, T } from '@/components/ui';
import { dateTime, naira } from '@/lib/format';
import { displayPhone } from '@/lib/phone';
import { bikeOrderStatus } from '@/lib/status';
import { errorMessage, supabase } from '@/lib/supabase';
import type { BikeOrder, BikeOrderStatus, Profile } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, space } from '@/theme';

type OrderRow = BikeOrder & { profiles: Pick<Profile, 'full_name' | 'phone'> | null };
type Filter = 'to_process' | BikeOrderStatus | 'all';

const nextStatus: Partial<Record<BikeOrderStatus, { to: BikeOrderStatus; label: string }>> = {
  paid: { to: 'processing', label: 'Start processing' },
  processing: { to: 'delivered', label: 'Mark delivered' },
};

export default function AdminBikeOrders() {
  const [filter, setFilter] = useState<Filter>('to_process');
  const [error, setError] = useState<string | null>(null);

  const { data, loading, reload, refreshing, refresh } = useQuery(async () => {
    let q = supabase
      .from('bike_orders')
      .select('*, bikes(name), profiles:customer_id(full_name, phone)')
      .order('created_at', { ascending: false })
      .limit(200);
    if (filter === 'to_process') q = q.in('status', ['paid', 'processing']);
    else if (filter !== 'all') q = q.eq('status', filter);
    const res = await q;
    return { data: (res.data as OrderRow[]) ?? [], error: res.error };
  }, [filter]);

  async function setStatus(id: string, status: BikeOrderStatus) {
    setError(null);
    const { error: e } = await supabase.from('bike_orders').update({ status }).eq('id', id);
    if (e) setError(await errorMessage(e));
    reload();
  }

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      <Choice<Filter>
        options={[
          { value: 'to_process', label: 'To process' },
          { value: 'pending_payment', label: 'Awaiting payment' },
          { value: 'delivered', label: 'Delivered' },
          { value: 'all', label: 'All' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {error ? <Banner tone="danger" message={error} /> : null}
      {loading ? (
        <Loading />
      ) : data?.length ? (
        data.map((o) => {
          const next = nextStatus[o.status];
          return (
            <Card key={o.id}>
              <Stack gap={space.sm}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="heading">{o.bikes?.name ?? 'Bike'}</T>
                  <Badge {...bikeOrderStatus[o.status]} />
                </Row>
                <T variant="caption" color={colors.textMuted}>
                  {o.profiles?.full_name} · {displayPhone(o.profiles?.phone)} · {dateTime(o.created_at)}
                </T>
                <T>{o.delivery_address}</T>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="heading" color={colors.primary}>
                    {naira(o.amount)}
                  </T>
                  <View style={{ flexDirection: 'row', gap: space.sm }}>
                    {o.status === 'pending_payment' ? <Button title="Cancel" size="sm" variant="danger" onPress={() => setStatus(o.id, 'cancelled')} /> : null}
                    {next ? <Button title={next.label} size="sm" onPress={() => setStatus(o.id, next.to)} /> : null}
                  </View>
                </Row>
              </Stack>
            </Card>
          );
        })
      ) : (
        <EmptyState icon="bag-handle-outline" title="No orders here" />
      )}
    </Screen>
  );
}
