import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Card, Field, Loading, Screen, Stack, T } from '@/components/ui';
import { naira } from '@/lib/format';
import { payWithPaystack } from '@/lib/payments';
import { errorMessage, publicImageUrl, supabase } from '@/lib/supabase';
import type { Bike } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, radius } from '@/theme';

export default function BikeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: bike, loading } = useQuery(async () => {
    const res = await supabase.from('bikes').select('*').eq('id', id).single();
    return { data: res.data as Bike, error: res.error };
  }, [id]);

  if (loading || !bike) return <Loading />;

  const img = publicImageUrl('bike-images', bike.image_path);
  const available = bike.stock > 0;

  async function buy() {
    setError(null);
    if (address.trim().length < 5) return setError('Enter the address where we should deliver the bike');
    setBusy(true);
    const { data: order, error: insertError } = await supabase
      .from('bike_orders')
      .insert({ bike_id: bike!.id, delivery_address: address.trim() })
      .select('id')
      .single();
    if (insertError || !order) {
      setBusy(false);
      return setError(await errorMessage(insertError));
    }
    const result = await payWithPaystack('bike_order', order.id);
    setBusy(false);
    if (!result.ok) return setError(`${result.message} Your order is saved under Activity.`);
    router.replace('/activity');
  }

  return (
    <Screen
      edges={[]}
      footer={
        <Button
          title={available ? `Buy for ${naira(bike.price)}` : 'Out of stock'}
          onPress={buy}
          loading={busy}
          disabled={!available}
          icon="card-outline"
        />
      }>
      <View style={{ aspectRatio: 16 / 10, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.navySoft }}>
        {img ? <Image source={{ uri: img }} style={{ flex: 1 }} contentFit="cover" /> : null}
      </View>
      <Stack gap={6}>
        <T variant="title">{bike.name}</T>
        <T variant="display" color={colors.primary}>
          {naira(bike.price)}
        </T>
        {bike.description ? <T color={colors.textMuted}>{bike.description}</T> : null}
      </Stack>
      <Card>
        <Field label="Delivery address" placeholder="Where should we bring the bike?" value={address} onChangeText={setAddress} multiline />
      </Card>
      <T variant="caption" color={colors.textMuted}>
        Want to pay in instalments? Contact SK Xpress to set up hire purchase.
      </T>
      {error ? <Banner tone="danger" message={error} /> : null}
    </Screen>
  );
}
