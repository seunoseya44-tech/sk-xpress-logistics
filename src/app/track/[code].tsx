import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { StatusTimeline } from '@/components/status-timeline';
import { Badge, Button, Card, EmptyState, KeyValue, Loading, Logo, Row, Screen, Stack, T } from '@/components/ui';
import { dateTime } from '@/lib/format';
import { deliveryStatus } from '@/lib/status';
import { supabase } from '@/lib/supabase';
import type { TrackingResult } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, space } from '@/theme';

export default function TrackResult() {
  const { code } = useLocalSearchParams<{ code: string }>();

  const { data, loading, reload, refreshing, refresh } = useQuery(async () => {
    const res = await supabase.rpc('track_delivery', { p_code: code });
    return { data: (res.data as TrackingResult | null) ?? null, error: res.error };
  }, [code]);

  // Poll gently while the parcel is moving (public users can't subscribe to private rows).
  useEffect(() => {
    if (!data || data.status === 'delivered' || data.status === 'cancelled') return;
    const t = setInterval(reload, 30000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.status]);

  return (
    <Screen edges={['top', 'bottom']} refreshing={refreshing} onRefresh={refresh}>
      <View style={{ maxWidth: 560, width: '100%', alignSelf: 'center', gap: space.lg }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Logo size="sm" />
          <Button title="New search" size="sm" variant="secondary" onPress={() => router.replace('/track')} />
        </Row>

        {loading ? <Loading /> : null}

        {!loading && !data ? (
          <EmptyState icon="help-circle-outline" title="Tracking code not found" message={`We couldn't find ${code}. Check the code and try again.`} />
        ) : null}

        {data ? (
          <>
            <Card>
              <Stack>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="title">{data.tracking_code}</T>
                  <Badge {...deliveryStatus[data.status]} />
                </Row>
                {data.pickup_area ? <KeyValue label="From" value={data.pickup_area} /> : null}
                {data.dropoff_area ? <KeyValue label="To" value={data.dropoff_area} /> : null}
                {data.rider_name ? <KeyValue label="Rider" value={data.rider_name} /> : null}
                {data.rider_location ? <KeyValue label="Rider last seen" value={dateTime(data.rider_location.updated_at)} /> : null}
              </Stack>
            </Card>
            <Card>
              <StatusTimeline status={data.status} events={data.events} />
            </Card>
            <T variant="caption" color={colors.textMuted} align="center">
              This page refreshes automatically.
            </T>
          </>
        ) : null}
      </View>
    </Screen>
  );
}
