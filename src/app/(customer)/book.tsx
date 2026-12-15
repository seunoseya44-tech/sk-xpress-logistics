import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Card, Choice, Field, Loading, Row, Screen, SectionTitle, Stack, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { naira } from '@/lib/format';
import { payWithPaystack } from '@/lib/payments';
import { displayPhone, isValidNigerianPhone, normalizePhone } from '@/lib/phone';
import { packageSizeLabel, paymentMethodLabel } from '@/lib/status';
import { errorMessage, supabase } from '@/lib/supabase';
import type { PackageSize, PaymentMethod, Zone } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, space } from '@/theme';

export default function BookDelivery() {
  const { profile } = useAuth();
  const { data: zones, loading } = useQuery(async () => {
    const res = await supabase.from('zones').select('*').eq('is_active', true).order('sort_order').order('name');
    return { data: (res.data as Zone[]) ?? [], error: res.error };
  });

  const [pickupZone, setPickupZone] = useState<string | null>(null);
  const [pickupAddress, setPickupAddress] = useState('');
  const [pickupName, setPickupName] = useState(profile?.full_name ?? '');
  const [pickupPhone, setPickupPhone] = useState(displayPhone(profile?.phone));
  const [dropoffZone, setDropoffZone] = useState<string | null>(null);
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [description, setDescription] = useState('');
  const [size, setSize] = useState<PackageSize>('small');
  const [method, setMethod] = useState<PaymentMethod>('online');
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Live price from the server (same function the database uses on insert).
  useEffect(() => {
    if (!pickupZone || !dropoffZone) return;
    let cancelled = false;
    supabase.rpc('quote_delivery', { p_from: pickupZone, p_to: dropoffZone, p_size: size }).then(({ data }) => {
      if (!cancelled) setQuote(data == null ? null : Number(data));
    });
    return () => {
      cancelled = true;
    };
  }, [pickupZone, dropoffZone, size]);

  async function submit() {
    setError(null);
    if (!pickupZone || !dropoffZone) return setError('Choose the pickup and drop-off areas');
    if (pickupAddress.trim().length < 5 || dropoffAddress.trim().length < 5) return setError('Enter full pickup and drop-off addresses');
    if (!pickupName.trim() || !isValidNigerianPhone(pickupPhone)) return setError('Enter the pickup contact name and a valid phone');
    if (!recipientName.trim() || !isValidNigerianPhone(recipientPhone)) return setError("Enter the recipient's name and a valid phone");
    if (!description.trim()) return setError('Tell us what you are sending');

    setBusy(true);
    const { data, error: insertError } = await supabase
      .from('deliveries')
      .insert({
        pickup_zone_id: pickupZone,
        pickup_address: pickupAddress.trim(),
        pickup_contact_name: pickupName.trim(),
        pickup_phone: normalizePhone(pickupPhone),
        dropoff_zone_id: dropoffZone,
        dropoff_address: dropoffAddress.trim(),
        recipient_name: recipientName.trim(),
        recipient_phone: normalizePhone(recipientPhone),
        package_description: description.trim(),
        package_size: size,
        payment_method: method,
        notes: notes.trim() || null,
      })
      .select('id')
      .single();

    if (insertError || !data) {
      setBusy(false);
      return setError(await errorMessage(insertError));
    }

    if (method === 'online') {
      const result = await payWithPaystack('delivery', data.id);
      if (!result.ok) {
        // Booking still exists; customer can pay from the delivery screen.
        setBusy(false);
        router.replace(`/delivery/${data.id}`);
        return;
      }
    }
    setBusy(false);
    router.replace(`/delivery/${data.id}`);
  }

  if (loading) return <Loading />;

  const price = pickupZone && dropoffZone ? quote : null;
  const zoneOptions = (zones ?? []).map((z) => ({ value: z.id, label: z.name }));

  return (
    <Screen
      edges={[]}
      footer={
        <Row style={{ justifyContent: 'space-between' }} gap={space.lg}>
          <View>
            <T variant="caption" color={colors.textMuted}>
              Delivery fee
            </T>
            <T variant="title">{price == null ? '—' : naira(price)}</T>
          </View>
          <Button
            title={method === 'online' ? 'Book & pay' : 'Book delivery'}
            onPress={submit}
            loading={busy}
            style={{ flex: 1 }}
          />
        </Row>
      }>
      {zoneOptions.length === 0 ? <Banner tone="warning" message="Delivery areas have not been set up yet. Please contact SK Xpress." /> : null}

      <Card>
        <Stack>
          <SectionTitle title="Pickup" />
          <Choice label="Area" options={zoneOptions} value={pickupZone} onChange={setPickupZone} />
          <Field label="Pickup address" placeholder="House number, street, landmark" value={pickupAddress} onChangeText={setPickupAddress} multiline />
          <Field label="Contact name" value={pickupName} onChangeText={setPickupName} />
          <Field label="Contact phone" keyboardType="phone-pad" value={pickupPhone} onChangeText={setPickupPhone} />
        </Stack>
      </Card>

      <Card>
        <Stack>
          <SectionTitle title="Drop-off" />
          <Choice label="Area" options={zoneOptions} value={dropoffZone} onChange={setDropoffZone} />
          <Field label="Drop-off address" placeholder="House number, street, landmark" value={dropoffAddress} onChangeText={setDropoffAddress} multiline />
          <Field label="Recipient name" value={recipientName} onChangeText={setRecipientName} />
          <Field label="Recipient phone" keyboardType="phone-pad" placeholder="0803 123 4567" value={recipientPhone} onChangeText={setRecipientPhone} />
        </Stack>
      </Card>

      <Card>
        <Stack>
          <SectionTitle title="Package" />
          <Field label="What are you sending?" placeholder="e.g. Documents, clothes, food" value={description} onChangeText={setDescription} />
          <Choice<PackageSize>
            label="Size"
            options={(Object.keys(packageSizeLabel) as PackageSize[]).map((k) => ({ value: k, label: packageSizeLabel[k] }))}
            value={size}
            onChange={setSize}
          />
          <Field label="Notes for the rider (optional)" value={notes} onChangeText={setNotes} multiline />
        </Stack>
      </Card>

      <Card>
        <Stack>
          <SectionTitle title="Payment" />
          <Choice<PaymentMethod>
            options={(Object.keys(paymentMethodLabel) as PaymentMethod[]).map((k) => ({ value: k, label: paymentMethodLabel[k] }))}
            value={method}
            onChange={setMethod}
          />
        </Stack>
      </Card>

      {error ? <Banner tone="danger" message={error} /> : null}
    </Screen>
  );
}
