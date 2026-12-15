import { router } from 'expo-router';
import { useState } from 'react';

import { Banner, Button, Card, Choice, Field, ListRow, Screen, SectionTitle, Stack, T } from '@/components/ui';
import { displayPhone, normalizePhone } from '@/lib/phone';
import { errorMessage, supabase } from '@/lib/supabase';
import type { PlanType, Profile } from '@/lib/types';
import { colors } from '@/theme';

export default function NewPlan() {
  const [phoneSearch, setPhoneSearch] = useState('');
  const [holder, setHolder] = useState<Profile | null>(null);
  const [searchMsg, setSearchMsg] = useState<string | null>(null);
  const [planType, setPlanType] = useState<PlanType>('remittance');
  const [frequency, setFrequency] = useState<'weekly' | 'monthly'>('weekly');
  const [bikeLabel, setBikeLabel] = useState('');
  const [installment, setInstallment] = useState('');
  const [total, setTotal] = useState('');
  const [alreadyPaid, setAlreadyPaid] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function findHolder() {
    setSearchMsg(null);
    setHolder(null);
    const { data } = await supabase.from('profiles').select('*').eq('phone', normalizePhone(phoneSearch)).maybeSingle();
    if (data) setHolder(data as Profile);
    else setSearchMsg('No account with this phone. Create one under Users first, then come back.');
  }

  async function save() {
    setError(null);
    const amount = Number(installment);
    const totalAmount = Number(total);
    if (!holder) return setError('Find the bike holder first');
    if (!amount || amount <= 0) return setError('Enter the instalment amount');
    if (planType === 'hire_purchase' && (!totalAmount || totalAmount < amount)) return setError('Enter the total hire purchase amount');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return setError('Start date must look like 2026-12-15');

    setBusy(true);
    const { data, error: e } = await supabase
      .from('bike_plans')
      .insert({
        holder_id: holder.id,
        plan_type: planType,
        frequency,
        bike_label: bikeLabel.trim(),
        installment_amount: amount,
        total_amount: planType === 'hire_purchase' ? totalAmount : null,
        amount_paid: Number(alreadyPaid) || 0,
        start_date: startDate,
      })
      .select('id')
      .single();
    if (e || !data) {
      setBusy(false);
      return setError(await errorMessage(e));
    }
    // Create the current period's due straight away.
    await supabase.rpc('admin_generate_dues');
    setBusy(false);
    router.replace(`/admin/plans/${data.id}`);
  }

  return (
    <Screen edges={[]} footer={<Button title="Create plan" onPress={save} loading={busy} />}>
      <Card>
        <Stack>
          <SectionTitle title="Bike holder" />
          {holder ? (
            <ListRow icon="person-outline" title={holder.full_name} subtitle={displayPhone(holder.phone)} right={<Button title="Change" size="sm" variant="ghost" onPress={() => setHolder(null)} />} />
          ) : (
            <>
              <Field label="Phone number" placeholder="0803 123 4567" keyboardType="phone-pad" value={phoneSearch} onChangeText={setPhoneSearch} onSubmitEditing={findHolder} />
              <Button title="Find" size="sm" variant="secondary" icon="search" onPress={findHolder} />
              {searchMsg ? <T variant="caption" color={colors.warning}>{searchMsg}</T> : null}
            </>
          )}
        </Stack>
      </Card>

      <Card>
        <Stack>
          <SectionTitle title="Plan" />
          <Choice<PlanType>
            options={[
              { value: 'remittance', label: 'Weekly remittance' },
              { value: 'hire_purchase', label: 'Hire purchase' },
            ]}
            value={planType}
            onChange={setPlanType}
          />
          <Choice<'weekly' | 'monthly'>
            label="How often"
            options={[
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
            ]}
            value={frequency}
            onChange={setFrequency}
          />
          <Field label="Bike plate / chassis number" placeholder="e.g. LSR-123-XY" value={bikeLabel} onChangeText={setBikeLabel} autoCapitalize="characters" />
          <Field label="Instalment amount" prefix="₦" keyboardType="numeric" placeholder="15000" value={installment} onChangeText={setInstallment} />
          {planType === 'hire_purchase' ? (
            <>
              <Field label="Total hire purchase amount" prefix="₦" keyboardType="numeric" placeholder="850000" value={total} onChangeText={setTotal} />
              <Field label="Already paid before using the app" prefix="₦" keyboardType="numeric" placeholder="0" value={alreadyPaid} onChangeText={setAlreadyPaid} hint="Deposit and any instalments paid at the office." />
            </>
          ) : null}
          <Field label="Start date" placeholder="YYYY-MM-DD" value={startDate} onChangeText={setStartDate} hint="Dues are created from this date onwards." />
        </Stack>
      </Card>
      {error ? <Banner tone="danger" message={error} /> : null}
    </Screen>
  );
}
