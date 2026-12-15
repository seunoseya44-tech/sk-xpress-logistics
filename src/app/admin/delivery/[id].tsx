import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { StatusTimeline } from '@/components/status-timeline';
import { Badge, Banner, Button, Card, Choice, Divider, KeyValue, Loading, Row, Screen, Stack, T } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { dateTime, naira } from '@/lib/format';
import { displayPhone } from '@/lib/phone';
import { deliveryStatus, packageSizeLabel, paymentMethodLabel } from '@/lib/status';
import { errorMessage, supabase } from '@/lib/supabase';
import type { Delivery, DeliveryEvent, Profile } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors } from '@/theme';

export default function AdminDelivery() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [riderId, setRiderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, reload } = useQuery(async () => {
    const [d, e, r] = await Promise.all([
      supabase.from('deliveries').select('*').eq('id', id).single(),
      supabase.from('delivery_events').select('*').eq('delivery_id', id).order('created_at'),
      supabase.from('profiles').select('*').eq('role', 'rider').eq('is_active', true).order('full_name'),
    ]);
    return {
      data: { delivery: d.data as Delivery, events: (e.data as DeliveryEvent[]) ?? [], riders: (r.data as Profile[]) ?? [] },
      error: d.error ?? e.error ?? r.error,
    };
  }, [id]);

  if (loading || !data?.delivery) return <Loading />;
  const d = data.delivery;
  const currentRider = data.riders.find((r) => r.id === d.rider_id);

  async function update(patch: Partial<Delivery>) {
    setError(null);
    setBusy(true);
    const { error: e } = await supabase.from('deliveries').update(patch).eq('id', d.id);
    setBusy(false);
    if (e) setError(await errorMessage(e));
    reload();
  }

  async function assign() {
    if (!riderId) return setError('Choose a rider first');
    await update({ rider_id: riderId, status: d.status === 'pending' ? 'assigned' : d.status });
  }

  async function cancel() {
    if (await confirm('Cancel this delivery?', 'The customer will see it as cancelled. Refund any online payment from Paystack.', 'Cancel delivery')) {
      await update({ status: 'cancelled' });
    }
  }

  const open = !['delivered', 'cancelled'].includes(d.status);

  return (
    <Screen edges={[]}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="title">{d.tracking_code}</T>
          <Badge {...deliveryStatus[d.status]} />
        </Row>
      </Card>
      {error ? <Banner tone="danger" message={error} /> : null}

      {open ? (
        <Card>
          <Stack>
            <T variant="heading">{currentRider ? `Rider: ${currentRider.full_name}` : 'Assign a rider'}</T>
            {data.riders.length ? (
              <Choice options={data.riders.map((r) => ({ value: r.id, label: r.full_name }))} value={riderId ?? d.rider_id} onChange={setRiderId} />
            ) : (
              <T color={colors.textMuted}>No riders yet. Add one under Users.</T>
            )}
            <Button title={currentRider ? 'Reassign rider' : 'Assign rider'} onPress={assign} loading={busy} disabled={!riderId || riderId === d.rider_id} />
          </Stack>
        </Card>
      ) : null}

      <Card>
        <StatusTimeline status={d.status} events={data.events.map((e) => ({ status: e.status, at: e.created_at }))} />
      </Card>

      <Card>
        <Stack>
          <KeyValue label="Pickup" value={d.pickup_address} />
          <KeyValue label="Pickup contact" value={`${d.pickup_contact_name}, ${displayPhone(d.pickup_phone)}`} />
          <Divider />
          <KeyValue label="Drop-off" value={d.dropoff_address} />
          <KeyValue label="Recipient" value={`${d.recipient_name}, ${displayPhone(d.recipient_phone)}`} />
          <Divider />
          <KeyValue label="Package" value={`${d.package_description} (${packageSizeLabel[d.package_size]})`} />
          {d.notes ? <KeyValue label="Notes" value={d.notes} /> : null}
          <KeyValue label="Fee" value={naira(d.price)} />
          <KeyValue label="Payment" value={`${paymentMethodLabel[d.payment_method]} · ${d.payment_status}`} />
          <KeyValue label="Booked" value={dateTime(d.created_at)} />
        </Stack>
      </Card>

      {open && d.payment_status === 'unpaid' && d.payment_method !== 'online' ? (
        <Button title="Mark cash as received" variant="secondary" icon="cash-outline" onPress={() => update({ payment_status: 'paid' })} />
      ) : null}
      {open ? <Button title="Cancel delivery" variant="danger" onPress={cancel} /> : null}
    </Screen>
  );
}
