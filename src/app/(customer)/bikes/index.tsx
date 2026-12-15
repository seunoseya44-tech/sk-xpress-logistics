import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Badge, Card, EmptyState, Loading, Row, Screen, T } from '@/components/ui';
import { naira } from '@/lib/format';
import { publicImageUrl, supabase } from '@/lib/supabase';
import type { Bike } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, radius, space } from '@/theme';

export default function Bikes() {
  const { data, loading, refreshing, refresh } = useQuery(async () => {
    const res = await supabase.from('bikes').select('*').eq('is_active', true).order('price');
    return { data: (res.data as Bike[]) ?? [], error: res.error };
  });

  if (loading) return <Loading />;

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      {data?.length ? (
        data.map((bike) => {
          const img = publicImageUrl('bike-images', bike.image_path);
          return (
            <Card key={bike.id} onPress={() => router.push(`/bikes/${bike.id}`)} style={{ padding: 0, overflow: 'hidden' }}>
              <View style={{ aspectRatio: 16 / 9, backgroundColor: colors.navySoft }}>
                {img ? <Image source={{ uri: img }} style={{ flex: 1 }} contentFit="cover" transition={200} /> : null}
              </View>
              <View style={{ padding: space.lg, gap: space.xs }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="heading" style={{ flex: 1 }}>
                    {bike.name}
                  </T>
                  <Badge label={bike.stock > 0 ? 'In stock' : 'Out of stock'} tone={bike.stock > 0 ? 'success' : 'neutral'} />
                </Row>
                <T variant="title" color={colors.primary}>
                  {naira(bike.price)}
                </T>
              </View>
            </Card>
          );
        })
      ) : (
        <EmptyState icon="bicycle-outline" title="No bikes listed yet" message="Check back soon or contact SK Xpress." />
      )}
      <View style={{ height: radius.sm }} />
    </Screen>
  );
}
