import { Stack as RouterStack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Badge, Banner, Button, Card, Divider, EmptyState, KeyValue, Loading, Row, Screen, SectionTitle, Stack, T } from '@/components/ui';
import { isOverdue, naira, shortDate } from '@/lib/format';
import { payWithPaystack } from '@/lib/payments';
import { dueStatus, planTypeLabel } from '@/lib/status';
import { supabase } from '@/lib/supabase';
import type { BikePlan, Due, PlanType } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, radius, space } from '@/theme';

export default function PlanPayments() {
  const { type } = useLocalSearchParams<{ type: PlanType }>();
  const [payingId, setPayingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const { data, loading, reload, refreshing, refresh } = useQuery(async () => {
    const plans = await supabase.from('bike_plans').select('*').eq('plan_type', type).order('created_at');
    const ids = (plans.data ?? []).map((p) => p.id);
    const dues = ids.length
      ? await supabase.from('dues').select('*').in('plan_id', ids).order('due_date', { ascending: false }).limit(60)
      : { data: [], error: null };
    return { data: { plans: (plans.data as BikePlan[]) ?? [], dues: (dues.data as Due[]) ?? [] }, error: plans.error ?? dues.error };
  }, [type]);

  async function pay(due: Due) {
    setPayingId(due.id);
    setMessage(null);
    const result = await payWithPaystack('due', due.id);
    setPayingId(null);
    setMessage(result.ok ? { tone: 'success', text: 'Payment received. Thank you!' } : { tone: 'danger', text: result.message });
    reload();
  }

  const title = type === 'hire_purchase' ? 'Hire purchase' : 'Weekly remittance';

  if (loading) return <Loading />;

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      <RouterStack.Screen options={{ title }} />
      {message ? <Banner tone={message.tone} message={message.text} /> : null}

      {!data?.plans.length ? (
        <EmptyState
          icon="bicycle-outline"
          title={`No ${planTypeLabel[type ?? 'remittance'].toLowerCase()} plan`}
          message="If you collected a bike from SK Xpress, ask the office to link it to your phone number."
        />
      ) : null}

      {data?.plans.map((plan) => {
        const planDues = data.dues.filter((d) => d.plan_id === plan.id);
        const open = planDues.filter((d) => d.status === 'unpaid' || d.status === 'partial').sort((a, b) => a.due_date.localeCompare(b.due_date));
        const history = planDues.filter((d) => d.status === 'paid' || d.status === 'waived');
        const balance = plan.total_amount != null ? Number(plan.total_amount) - Number(plan.amount_paid) : null;
        const progress = plan.total_amount ? Math.min(1, Number(plan.amount_paid) / Number(plan.total_amount)) : 0;

        return (
          <Stack key={plan.id}>
            <Card style={{ backgroundColor: colors.navy, borderColor: colors.navy }}>
              <Stack gap={space.sm}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="label" color="#B9C4D6">
                    {plan.bike_label || 'Your bike'}
                  </T>
                  <Badge label={plan.status === 'completed' ? 'Completed' : plan.status === 'suspended' ? 'Suspended' : 'Active'} tone={plan.status === 'active' ? 'brand' : 'neutral'} />
                </Row>
                {balance != null ? (
                  <>
                    <T variant="caption" color="#B9C4D6">
                      Balance to own your bike
                    </T>
                    <T variant="display" color={colors.white}>
                      {naira(balance)}
                    </T>
                    <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: '#1D3358', overflow: 'hidden' }}>
                      <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: colors.primary }} />
                    </View>
                    <T variant="caption" color="#B9C4D6">
                      {naira(plan.amount_paid)} paid of {naira(plan.total_amount)} · {Math.round(progress * 100)}%
                    </T>
                  </>
                ) : (
                  <>
                    <T variant="caption" color="#B9C4D6">
                      {plan.frequency === 'weekly' ? 'Weekly' : 'Monthly'} remittance
                    </T>
                    <T variant="display" color={colors.white}>
                      {naira(plan.installment_amount)}
                    </T>
                    <T variant="caption" color="#B9C4D6">
                      Total paid so far: {naira(plan.amount_paid)}
                    </T>
                  </>
                )}
              </Stack>
            </Card>

            <SectionTitle title="To pay" />
            {open.length ? (
              open.map((due) => {
                const remaining = Number(due.amount) - Number(due.amount_paid);
                const late = isOverdue(due.due_date, due.status);
                return (
                  <Card key={due.id}>
                    <Row style={{ justifyContent: 'space-between' }} gap={space.md}>
                      <View style={{ gap: 2, flex: 1 }}>
                        <T variant="heading">{naira(remaining)}</T>
                        <T variant="caption" color={late ? colors.danger : colors.textMuted}>
                          {late ? 'Overdue · was due ' : 'Due '}
                          {shortDate(due.due_date)}
                        </T>
                      </View>
                      <Button title="Pay" size="sm" onPress={() => pay(due)} loading={payingId === due.id} disabled={!!payingId} />
                    </Row>
                  </Card>
                );
              })
            ) : (
              <Card>
                <T color={colors.textMuted}>You are all caught up. Nothing to pay right now.</T>
              </Card>
            )}

            {history.length ? (
              <>
                <SectionTitle title="History" />
                <Card>
                  <Stack>
                    {history.map((due, i) => (
                      <View key={due.id} style={{ gap: space.md }}>
                        {i > 0 ? <Divider /> : null}
                        <KeyValue
                          label={`Period of ${shortDate(due.period_start)}`}
                          value={
                            <Row>
                              <T>{naira(due.amount)}</T>
                              <Badge {...dueStatus[due.status]} />
                            </Row>
                          }
                        />
                      </View>
                    ))}
                  </Stack>
                </Card>
              </>
            ) : null}
          </Stack>
        );
      })}
    </Screen>
  );
}
