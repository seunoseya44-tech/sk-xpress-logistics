import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Badge, Banner, Button, Card, Divider, EmptyState, KeyValue, Loading, Row, Screen, SectionTitle, Stack, T } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { isOverdue, naira, shortDate } from '@/lib/format';
import { displayPhone } from '@/lib/phone';
import { dueStatus, planTypeLabel } from '@/lib/status';
import { errorMessage, supabase } from '@/lib/supabase';
import type { BikePlan, Due } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, space } from '@/theme';

export default function AdminPlan() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, loading, reload, refreshing, refresh } = useQuery(async () => {
    const [p, d] = await Promise.all([
      supabase.from('bike_plans').select('*, profiles:holder_id(full_name, phone)').eq('id', id).single(),
      supabase.from('dues').select('*').eq('plan_id', id).order('due_date', { ascending: false }),
    ]);
    return { data: { plan: p.data as BikePlan, dues: (d.data as Due[]) ?? [] }, error: p.error ?? d.error };
  }, [id]);

  if (loading || !data?.plan) return <Loading />;
  const { plan, dues } = data;

  async function run(key: string, fn: () => PromiseLike<{ error: unknown }>) {
    setError(null);
    setBusyId(key);
    const { error: e } = await fn();
    setBusyId(null);
    if (e) setError(await errorMessage(e));
    reload();
  }

  async function recordCash(due: Due) {
    const remaining = Number(due.amount) - Number(due.amount_paid);
    if (await confirm('Record cash / transfer payment?', `Mark ${naira(remaining)} as received for ${shortDate(due.period_start)}.`, 'Record payment')) {
      await run(due.id, () => supabase.rpc('admin_record_payment', { p_due: due.id, p_amount: remaining, p_channel: 'cash' }));
    }
  }

  async function waive(due: Due) {
    if (await confirm('Waive this due?', 'The holder will no longer owe it.', 'Waive')) {
      await run(due.id, () => supabase.from('dues').update({ status: 'waived' }).eq('id', due.id));
    }
  }

  async function setPlanStatus(status: BikePlan['status']) {
    await run('plan', () => supabase.from('bike_plans').update({ status }).eq('id', plan.id));
  }

  const balance = plan.total_amount != null ? Number(plan.total_amount) - Number(plan.amount_paid) : null;
  const owed = dues.filter((d) => d.status === 'unpaid' || d.status === 'partial').reduce((s, d) => s + Number(d.amount) - Number(d.amount_paid), 0);

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      <Card>
        <Stack>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="title">{plan.profiles?.full_name}</T>
            <Badge label={plan.status} tone={plan.status === 'active' ? 'brand' : 'neutral'} />
          </Row>
          <KeyValue label="Phone" value={displayPhone(plan.profiles?.phone)} />
          <KeyValue label="Plan" value={`${planTypeLabel[plan.plan_type]} (${plan.frequency})`} />
          <KeyValue label="Bike" value={plan.bike_label || '—'} />
          <KeyValue label="Instalment" value={naira(plan.installment_amount)} />
          <KeyValue label="Started" value={shortDate(plan.start_date)} />
          <Divider />
          <KeyValue label="Total paid" value={naira(plan.amount_paid)} />
          {balance != null ? <KeyValue label="Balance to own" value={naira(balance)} /> : null}
          <KeyValue label="Currently owed" value={<T color={owed > 0 ? colors.danger : colors.success}>{naira(owed)}</T>} />
        </Stack>
      </Card>
      {error ? <Banner tone="danger" message={error} /> : null}

      <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
        <Button title="Create this period's dues" size="sm" variant="secondary" icon="refresh" onPress={() => run('gen', () => supabase.rpc('admin_generate_dues'))} loading={busyId === 'gen'} />
        {plan.status === 'active' ? (
          <Button title="Suspend plan" size="sm" variant="danger" onPress={() => setPlanStatus('suspended')} />
        ) : plan.status === 'suspended' ? (
          <Button title="Reactivate plan" size="sm" variant="secondary" onPress={() => setPlanStatus('active')} />
        ) : null}
      </Row>

      <SectionTitle title="Dues" />
      {dues.length ? (
        dues.map((due) => {
          const open = due.status === 'unpaid' || due.status === 'partial';
          const late = isOverdue(due.due_date, due.status);
          return (
            <Card key={due.id}>
              <Row style={{ justifyContent: 'space-between' }} gap={space.md}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="heading">
                    {naira(due.amount)}
                    {Number(due.amount_paid) > 0 && open ? ` (${naira(due.amount_paid)} paid)` : ''}
                  </T>
                  <T variant="caption" color={late ? colors.danger : colors.textMuted}>
                    Period {shortDate(due.period_start)} · due {shortDate(due.due_date)}
                    {late ? ' · overdue' : ''}
                  </T>
                </View>
                <Badge {...dueStatus[due.status]} />
              </Row>
              {open ? (
                <Row gap={space.sm} style={{ marginTop: space.md }}>
                  <Button title="Record cash" size="sm" variant="secondary" icon="cash-outline" onPress={() => recordCash(due)} loading={busyId === due.id} />
                  <Button title="Waive" size="sm" variant="ghost" onPress={() => waive(due)} />
                </Row>
              ) : null}
            </Card>
          );
        })
      ) : (
        <EmptyState icon="calendar-outline" title="No dues yet" message="Dues are created automatically every day for active plans." />
      )}
    </Screen>
  );
}
