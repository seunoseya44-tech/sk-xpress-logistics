import { router } from 'expo-router';
import { useState } from 'react';

import { Badge, Button, Choice, EmptyState, Field, ListRow, Loading, Screen } from '@/components/ui';
import { naira } from '@/lib/format';
import { displayPhone } from '@/lib/phone';
import { planTypeLabel } from '@/lib/status';
import { supabase } from '@/lib/supabase';
import type { BikePlan, PlanType } from '@/lib/types';
import { useQuery } from '@/lib/use-query';

type Filter = 'all' | PlanType;

export default function AdminPlans() {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const { data, loading, refreshing, refresh } = useQuery(async () => {
    let q = supabase.from('bike_plans').select('*, profiles:holder_id(full_name, phone)').order('created_at', { ascending: false });
    if (filter !== 'all') q = q.eq('plan_type', filter);
    const res = await q;
    return { data: (res.data as BikePlan[]) ?? [], error: res.error };
  }, [filter]);

  const term = search.trim().toLowerCase();
  const rows = (data ?? []).filter(
    (p) =>
      !term ||
      p.profiles?.full_name.toLowerCase().includes(term) ||
      (p.profiles?.phone ?? '').includes(term.replace(/^0/, '')) ||
      p.bike_label.toLowerCase().includes(term),
  );

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      <Button title="New bike plan" icon="add" onPress={() => router.push('/admin/plans/new')} />
      <Field label="Search" placeholder="Name, phone or bike plate" value={search} onChangeText={setSearch} />
      <Choice<Filter>
        options={[
          { value: 'all', label: 'All' },
          { value: 'remittance', label: 'Remittance' },
          { value: 'hire_purchase', label: 'Hire purchase' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {loading ? (
        <Loading />
      ) : rows.length ? (
        rows.map((p) => (
          <ListRow
            key={p.id}
            icon={p.plan_type === 'hire_purchase' ? 'wallet-outline' : 'calendar-outline'}
            title={p.profiles?.full_name ?? 'Unknown holder'}
            subtitle={`${planTypeLabel[p.plan_type]} · ${naira(p.installment_amount)}/${p.frequency === 'weekly' ? 'wk' : 'mo'} · ${p.bike_label || 'no plate'} · ${displayPhone(p.profiles?.phone)}`}
            right={<Badge label={p.status} tone={p.status === 'active' ? 'brand' : p.status === 'completed' ? 'success' : 'neutral'} />}
            onPress={() => router.push(`/admin/plans/${p.id}`)}
          />
        ))
      ) : (
        <EmptyState icon="wallet-outline" title="No bike plans yet" message="Create one for each rider on remittance or hire purchase." />
      )}
    </Screen>
  );
}
