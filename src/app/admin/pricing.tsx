import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Card, Choice, Divider, Field, KeyValue, Loading, Row, Screen, SectionTitle, Stack, T } from '@/components/ui';
import { naira } from '@/lib/format';
import { errorMessage, supabase } from '@/lib/supabase';
import type { Zone, ZoneRate } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, space } from '@/theme';

type Settings = { size_surcharge: { small: number; medium: number; large: number }; default_delivery_price: number; support_phone: string; support_whatsapp: string };

export default function AdminPricing() {
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [newZone, setNewZone] = useState('');
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [ratePrice, setRatePrice] = useState('');
  // Unsaved edits; falls back to what's stored until the admin changes something.
  const [draft, setSettings] = useState<Settings | null>(null);

  const { data, loading, reload } = useQuery(async () => {
    const [z, r, s] = await Promise.all([
      supabase.from('zones').select('*').order('sort_order').order('name'),
      supabase.from('zone_rates').select('*'),
      supabase.from('app_settings').select('*'),
    ]);
    return {
      data: {
        zones: (z.data as Zone[]) ?? [],
        rates: (r.data as ZoneRate[]) ?? [],
        settings: Object.fromEntries((s.data ?? []).map((row) => [row.key, row.value])) as Settings,
      },
      error: z.error ?? r.error ?? s.error,
    };
  });

  const settings = draft ?? data?.settings ?? null;

  async function act(fn: () => PromiseLike<{ error: unknown }>, ok: string) {
    setMsg(null);
    const { error } = await fn();
    setMsg(error ? { tone: 'danger', text: await errorMessage(error) } : { tone: 'success', text: ok });
    reload();
  }

  if (loading || !data || !settings) return <Loading />;
  const zoneName = (id: string) => data.zones.find((z) => z.id === id)?.name ?? '?';

  return (
    <Screen edges={[]}>
      {msg ? <Banner tone={msg.tone} message={msg.text} /> : null}

      <Card>
        <Stack>
          <SectionTitle title="Delivery areas" />
          <T variant="caption" color={colors.textMuted}>
            Customers pick a pickup and drop-off area. The price comes from the rates below.
          </T>
          <Row gap={space.sm}>
            <View style={{ flex: 1 }}>
              <Field label="New area" placeholder="e.g. Ikeja" value={newZone} onChangeText={setNewZone} />
            </View>
          </Row>
          <Button
            title="Add area"
            size="sm"
            icon="add"
            onPress={() => newZone.trim() && act(() => supabase.from('zones').insert({ name: newZone.trim(), sort_order: data.zones.length }), `Added ${newZone.trim()}`).then(() => setNewZone(''))}
          />
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {data.zones.map((z) => (
              <Button
                key={z.id}
                title={z.is_active ? z.name : `${z.name} (off)`}
                size="sm"
                variant="secondary"
                onPress={() => act(() => supabase.from('zones').update({ is_active: !z.is_active }).eq('id', z.id), `${z.name} ${z.is_active ? 'hidden' : 'shown'}`)}
              />
            ))}
          </Row>
          <T variant="caption" color={colors.textFaint}>
            Tap an area to hide or show it.
          </T>
        </Stack>
      </Card>

      <Card>
        <Stack>
          <SectionTitle title="Rates between areas" />
          <Choice label="From" options={data.zones.map((z) => ({ value: z.id, label: z.name }))} value={from} onChange={setFrom} />
          <Choice label="To" options={data.zones.map((z) => ({ value: z.id, label: z.name }))} value={to} onChange={setTo} />
          <Field label="Price" prefix="₦" keyboardType="numeric" value={ratePrice} onChangeText={setRatePrice} hint="Same price applies in both directions." />
          <Button
            title="Save rate"
            size="sm"
            onPress={() => {
              if (!from || !to || !Number(ratePrice)) return setMsg({ tone: 'danger', text: 'Choose both areas and a price' });
              act(
                async () => {
                  await supabase.from('zone_rates').delete().eq('from_zone_id', to).eq('to_zone_id', from);
                  return supabase.from('zone_rates').upsert({ from_zone_id: from, to_zone_id: to, price: Number(ratePrice) });
                },
                'Rate saved',
              );
            }}
          />
          <Divider />
          {data.rates.length ? (
            data.rates.map((r) => (
              <KeyValue
                key={`${r.from_zone_id}-${r.to_zone_id}`}
                label={`${zoneName(r.from_zone_id)} ↔ ${zoneName(r.to_zone_id)}`}
                value={naira(r.price)}
              />
            ))
          ) : (
            <T color={colors.textMuted}>No rates yet. Unlisted routes use the default price below.</T>
          )}
        </Stack>
      </Card>

      <Card>
        <Stack>
          <SectionTitle title="Defaults & support" />
          <Field
            label="Default delivery price"
            prefix="₦"
            keyboardType="numeric"
            value={String(settings.default_delivery_price ?? '')}
            onChangeText={(v) => setSettings({ ...settings, default_delivery_price: Number(v.replace(/\D/g, '')) })}
          />
          {(['small', 'medium', 'large'] as const).map((size) => (
            <Field
              key={size}
              label={`Extra charge: ${size} package`}
              prefix="₦"
              keyboardType="numeric"
              value={String(settings.size_surcharge?.[size] ?? 0)}
              onChangeText={(v) => setSettings({ ...settings, size_surcharge: { ...settings.size_surcharge, [size]: Number(v.replace(/\D/g, '')) } })}
            />
          ))}
          <Field label="Support phone" keyboardType="phone-pad" placeholder="+2348031234567" value={settings.support_phone} onChangeText={(support_phone) => setSettings({ ...settings, support_phone })} />
          <Field label="WhatsApp number" keyboardType="phone-pad" placeholder="2348031234567" value={settings.support_whatsapp} onChangeText={(support_whatsapp) => setSettings({ ...settings, support_whatsapp })} hint="International format without +, used for wa.me links." />
          <Button
            title="Save settings"
            onPress={() =>
              act(
                () =>
                  supabase.from('app_settings').upsert(
                    (Object.keys(settings) as (keyof Settings)[]).map((key) => ({ key, value: settings[key] })),
                  ),
                'Settings saved',
              )
            }
          />
        </Stack>
      </Card>
    </Screen>
  );
}
