import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';

import { Badge, Banner, Button, Card, Choice, EmptyState, ListRow, Loading, Logo, Row, Screen, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { dateTime, naira } from '@/lib/format';
import { useRiderLocation } from '@/lib/rider-location';
import { deliveryStatus } from '@/lib/status';
import { supabase } from '@/lib/supabase';
import type { Delivery } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors } from '@/theme';

type Tab = 'active' | 'done';

export default function RiderJobs() {
  const { profile, signOut } = useAuth();
  const { online, error, setOnline } = useRiderLocation();
  const [tab, setTab] = useState<Tab>('active');

  const { data, loading, reload, refreshing, refresh } = useQuery(async () => {
    const res = await supabase
      .from('deliveries')
      .select('*')
      .eq('rider_id', profile!.id)
      .order('updated_at', { ascending: false })
      .limit(100);
    return { data: (res.data as Delivery[]) ?? [], error: res.error };
  });

  // New assignments appear without pulling to refresh.
  useEffect(() => {
    const channel = supabase
      .channel('rider-jobs')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries', filter: `rider_id=eq.${profile!.id}` }, () => reload())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const active = (data ?? []).filter((d) => ['assigned', 'picked_up', 'in_transit'].includes(d.status));
  const done = (data ?? []).filter((d) => d.status === 'delivered');
  const list = tab === 'active' ? active : done;
  const today = new Date().toDateString();
  const deliveredToday = done.filter((d) => new Date(d.updated_at).toDateString() === today).length;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Logo size="sm" />
        <Row style={{ gap: 4 }}>
          <Button title="Password" size="sm" variant="ghost" icon="key-outline" onPress={() => router.push('/change-password')} />
          <Button title="Sign out" size="sm" variant="ghost" onPress={signOut} />
        </Row>
      </Row>

      <View style={{ gap: 4 }}>
        <T variant="display">Hi, {profile?.full_name.split(' ')[0]}</T>
        <T color={colors.textMuted}>
          {active.length} active job{active.length === 1 ? '' : 's'} · {deliveredToday} delivered today
        </T>
      </View>

      <Card style={{ backgroundColor: online ? colors.successSoft : colors.surface }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="heading">{online ? 'You are online' : 'You are offline'}</T>
            <T variant="caption" color={colors.textMuted}>
              {online ? 'Customers can see your location on active jobs.' : 'Go online to share your location while delivering.'}
            </T>
          </View>
          <Switch value={online} onValueChange={setOnline} trackColor={{ true: colors.success, false: colors.border }} />
        </Row>
      </Card>
      {error ? <Banner tone="danger" message={error} /> : null}

      <Choice<Tab>
        options={[
          { value: 'active', label: `Active (${active.length})` },
          { value: 'done', label: 'Completed' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {loading ? (
        <Loading />
      ) : list.length ? (
        list.map((d) => (
          <ListRow
            key={d.id}
            icon="navigate-outline"
            title={`${d.tracking_code} · ${naira(d.price)}`}
            subtitle={`${d.dropoff_address}\n${dateTime(d.updated_at)}`}
            right={<Badge {...deliveryStatus[d.status]} />}
            onPress={() => router.push(`/rider/job/${d.id}`)}
          />
        ))
      ) : (
        <EmptyState
          icon={tab === 'active' ? 'bicycle-outline' : 'checkmark-done-outline'}
          title={tab === 'active' ? 'No active jobs' : 'No completed jobs yet'}
          message={tab === 'active' ? 'New jobs assigned by the office will appear here.' : undefined}
        />
      )}
    </Screen>
  );
}
