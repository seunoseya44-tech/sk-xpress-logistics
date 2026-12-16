import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Share } from 'react-native';

import { StatusTimeline } from '@/components/status-timeline';
import { Badge, Banner, Button, Card, Divider, KeyValue, Loading, Row, Screen, Stack, T } from '@/components/ui';
import { dateTime, naira } from '@/lib/format';
import { payWithPaystack } from '@/lib/payments';
import { displayPhone } from '@/lib/phone';
import { deliveryStatus, packageSizeLabel, paymentMethodLabel } from '@/lib/status';
import { errorMessage, supabase } from '@/lib/supabase';
import type { Delivery, DeliveryEvent } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, radius } from '@/theme';

export default function DeliveryDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);

  const { data, loading, reload, refreshing, refresh } = useQuery(async () => {
    const [d, e] = await Promise.all([
      supabase.from('deliveries').select('*').eq('id', id).single(),
      supabase.from('delivery_events').select('*').eq('delivery_id', id).order('created_at'),
    ]);
    return { data: { delivery: d.data as Delivery, events: (e.data as DeliveryEvent[]) ?? [] }, error: d.error };
  }, [id]);

  // Live updates while a rider is working on it.
  useEffect(() => {
    const channel = supabase
      .channel(`delivery-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'deliveries', filter: `id=eq.${id}` }, () => reload())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const delivery = data?.delivery;

  useEffect(() => {
    if (!delivery?.proof_photo_path) return;
    supabase.storage
      .from('delivery-proofs')
      .createSignedUrl(delivery.proof_photo_path, 3600)
      .then(({ data: signed }) => setProofUrl(signed?.signedUrl ?? null));
  }, [delivery?.proof_photo_path]);

  if (loading || !delivery) return <Loading />;

  const canPay = delivery.payment_method === 'online' && delivery.payment_status === 'unpaid' && delivery.status !== 'cancelled';
  const canCancel = ['pending', 'assigned'].includes(delivery.status) && delivery.payment_status === 'unpaid';

  async function pay() {
    setBusy(true);
    const result = await payWithPaystack('delivery', delivery!.id);
    setBusy(false);
    setMessage(result.ok ? null : result.message);
    reload();
  }

  async function cancel() {
    const doCancel = async () => {
      const { error } = await supabase.rpc('cancel_delivery', { p_delivery: delivery!.id });
      if (error) setMessage(await errorMessage(error));
      reload();
    };
    if (Platform.OS === 'web') return doCancel();
    Alert.alert('Cancel delivery?', 'This cannot be undone.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel delivery', style: 'destructive', onPress: doCancel },
    ]);
  }

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      <Card>
        <Stack>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="title">{delivery.tracking_code}</T>
            <Badge {...deliveryStatus[delivery.status]} />
          </Row>
          <Button
            title="Share tracking code"
            size="sm"
            variant="secondary"
            icon="share-social-outline"
            onPress={() => Share.share({ message: `Track your SK Xpress parcel (code ${delivery.tracking_code}): https://track.skxpress.com.ng/${delivery.tracking_code}` })}
          />
        </Stack>
      </Card>

      {canPay ? <Banner tone="warning" message="Payment pending. Pay now so we can dispatch a rider." /> : null}
      {message ? <Banner tone="danger" message={message} /> : null}

      <Card>
        <StatusTimeline status={delivery.status} events={data.events.map((e) => ({ status: e.status, at: e.created_at }))} />
      </Card>

      <Card>
        <Stack>
          <KeyValue label="From" value={`${delivery.pickup_address}`} />
          <KeyValue label="Pickup contact" value={`${delivery.pickup_contact_name}, ${displayPhone(delivery.pickup_phone)}`} />
          <Divider />
          <KeyValue label="To" value={delivery.dropoff_address} />
          <KeyValue label="Recipient" value={`${delivery.recipient_name}, ${displayPhone(delivery.recipient_phone)}`} />
          <Divider />
          <KeyValue label="Package" value={`${delivery.package_description} (${packageSizeLabel[delivery.package_size]})`} />
          <KeyValue label="Payment" value={paymentMethodLabel[delivery.payment_method]} />
          <KeyValue label="Fee" value={naira(delivery.price)} />
          <KeyValue label="Status" value={<Badge label={delivery.payment_status === 'paid' ? 'Paid' : 'Unpaid'} tone={delivery.payment_status === 'paid' ? 'success' : 'warning'} />} />
          <KeyValue label="Booked" value={dateTime(delivery.created_at)} />
        </Stack>
      </Card>

      {proofUrl ? (
        <Card>
          <Stack>
            <T variant="heading">Proof of delivery</T>
            <Image source={{ uri: proofUrl }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md }} contentFit="cover" />
          </Stack>
        </Card>
      ) : null}

      {canPay ? <Button title={`Pay ${naira(delivery.price)}`} onPress={pay} loading={busy} icon="card-outline" /> : null}
      {canCancel ? <Button title="Cancel delivery" variant="danger" onPress={cancel} /> : null}
      {delivery.status === 'delivered' ? (
        <T variant="caption" color={colors.textMuted} align="center">
          Thank you for choosing SK Xpress Logistics.
        </T>
      ) : null}
    </Screen>
  );
}
