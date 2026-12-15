import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Badge, Banner, Button, Card, Divider, KeyValue, Loading, Row, Screen, Stack, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { naira } from '@/lib/format';
import { displayPhone } from '@/lib/phone';
import { deliveryStatus, packageSizeLabel, paymentMethodLabel, riderNextStep } from '@/lib/status';
import { errorMessage, supabase } from '@/lib/supabase';
import type { Delivery } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { space } from '@/theme';

function mapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export default function RiderJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: job, loading, reload } = useQuery(async () => {
    const res = await supabase.from('deliveries').select('*').eq('id', id).single();
    return { data: res.data as Delivery, error: res.error };
  }, [id]);

  if (loading || !job) return <Loading />;

  const next = riderNextStep[job.status];
  const collectCash = job.payment_status === 'unpaid' && job.payment_method !== 'online';

  async function advance() {
    if (!next || !job) return;
    setError(null);
    setBusy(true);
    try {
      let proofPath: string | null = null;
      if (next.to === 'delivered') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) throw new Error('Camera permission is needed for proof of delivery');
        const shot = await ImagePicker.launchCameraAsync({ quality: 0.5, allowsEditing: false });
        if (shot.canceled) return;
        const asset = shot.assets[0];
        const body = await (await fetch(asset.uri)).arrayBuffer();
        proofPath = `${profile!.id}/${job.id}-${Date.now()}.jpg`;
        const up = await supabase.storage.from('delivery-proofs').upload(proofPath, body, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
      }
      const { error: rpcError } = await supabase.rpc('rider_update_status', {
        p_delivery: job.id,
        p_status: next.to,
        p_proof_path: proofPath,
      });
      if (rpcError) throw rpcError;
      reload();
    } catch (e) {
      setError(await errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const pickupStage = job.status === 'assigned';

  return (
    <Screen
      edges={[]}
      footer={next ? <Button title={next.action} onPress={advance} loading={busy} icon={next.to === 'delivered' ? 'camera-outline' : 'arrow-forward'} /> : undefined}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="title">{job.tracking_code}</T>
          <Badge {...deliveryStatus[job.status]} />
        </Row>
      </Card>

      {collectCash ? <Banner tone="warning" message={`Collect ${naira(job.price)} cash (${paymentMethodLabel[job.payment_method].toLowerCase()}).`} /> : null}
      {error ? <Banner tone="danger" message={error} /> : null}

      <Card>
        <Stack>
          <T variant="heading">{pickupStage ? 'Go to pickup' : 'Pickup'}</T>
          <T>{job.pickup_address}</T>
          <KeyValue label="Contact" value={`${job.pickup_contact_name}, ${displayPhone(job.pickup_phone)}`} />
          <Row gap={space.sm}>
            <Button title="Call" size="sm" variant="secondary" icon="call-outline" onPress={() => Linking.openURL(`tel:+${job.pickup_phone}`)} />
            <Button title="Directions" size="sm" variant="secondary" icon="navigate-outline" onPress={() => Linking.openURL(mapsUrl(job.pickup_address))} />
          </Row>
        </Stack>
      </Card>

      <Card>
        <Stack>
          <T variant="heading">{pickupStage ? 'Then deliver to' : 'Deliver to'}</T>
          <T>{job.dropoff_address}</T>
          <KeyValue label="Recipient" value={`${job.recipient_name}, ${displayPhone(job.recipient_phone)}`} />
          <Row gap={space.sm}>
            <Button title="Call" size="sm" variant="secondary" icon="call-outline" onPress={() => Linking.openURL(`tel:+${job.recipient_phone}`)} />
            <Button title="Directions" size="sm" variant="secondary" icon="navigate-outline" onPress={() => Linking.openURL(mapsUrl(job.dropoff_address))} />
          </Row>
        </Stack>
      </Card>

      <Card>
        <Stack>
          <KeyValue label="Package" value={`${job.package_description} (${packageSizeLabel[job.package_size]})`} />
          {job.notes ? (
            <>
              <Divider />
              <KeyValue label="Notes" value={job.notes} />
            </>
          ) : null}
          <Divider />
          <KeyValue label="Fee" value={naira(job.price)} />
          <KeyValue label="Payment" value={job.payment_status === 'paid' ? 'Paid' : paymentMethodLabel[job.payment_method]} />
        </Stack>
      </Card>
    </Screen>
  );
}
