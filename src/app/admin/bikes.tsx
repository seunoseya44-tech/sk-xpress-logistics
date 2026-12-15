import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';

import { Badge, Banner, Button, Card, EmptyState, Field, Loading, Row, Screen, SectionTitle, Stack, T } from '@/components/ui';
import { naira } from '@/lib/format';
import { errorMessage, publicImageUrl, supabase } from '@/lib/supabase';
import type { Bike } from '@/lib/types';
import { useQuery } from '@/lib/use-query';
import { colors, radius, space } from '@/theme';

export default function AdminBikes() {
  const [editing, setEditing] = useState<Partial<Bike> | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, reload, refreshing, refresh } = useQuery(async () => {
    const res = await supabase.from('bikes').select('*').order('created_at', { ascending: false });
    return { data: (res.data as Bike[]) ?? [], error: res.error };
  });

  async function pickImage() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [16, 10] });
    if (!res.canceled) setImageUri(res.assets[0].uri);
  }

  async function save() {
    if (!editing) return;
    setError(null);
    if (!editing.name?.trim()) return setError('Enter the bike name');
    if (!editing.price || Number(editing.price) <= 0) return setError('Enter the price');
    setBusy(true);
    try {
      let image_path = editing.image_path ?? null;
      if (imageUri) {
        const body = await (await fetch(imageUri)).arrayBuffer();
        image_path = `bikes/${Date.now()}.jpg`;
        const up = await supabase.storage.from('bike-images').upload(image_path, body, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
      }
      const row = {
        name: editing.name.trim(),
        description: editing.description?.trim() ?? '',
        price: Number(editing.price),
        stock: Number(editing.stock ?? 0),
        is_active: editing.is_active ?? true,
        image_path,
      };
      const { error: e } = editing.id
        ? await supabase.from('bikes').update(row).eq('id', editing.id)
        : await supabase.from('bikes').insert(row);
      if (e) throw e;
      setEditing(null);
      setImageUri(null);
      reload();
    } catch (e) {
      setError(await errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const preview = imageUri ?? publicImageUrl('bike-images', editing?.image_path);

  return (
    <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
      {editing ? (
        <Card>
          <Stack>
            <SectionTitle title={editing.id ? 'Edit bike' : 'New bike'} action={<Button title="Close" size="sm" variant="ghost" onPress={() => { setEditing(null); setImageUri(null); }} />} />
            <View style={{ aspectRatio: 16 / 10, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.navySoft }}>
              {preview ? <Image source={{ uri: preview }} style={{ flex: 1 }} contentFit="cover" /> : null}
            </View>
            <Button title={preview ? 'Change photo' : 'Add photo'} size="sm" variant="secondary" icon="image-outline" onPress={pickImage} />
            <Field label="Name" placeholder="e.g. Bajaj Boxer BM 150" value={editing.name ?? ''} onChangeText={(name) => setEditing({ ...editing, name })} />
            <Field label="Price" prefix="₦" keyboardType="numeric" value={editing.price ? String(editing.price) : ''} onChangeText={(v) => setEditing({ ...editing, price: Number(v.replace(/\D/g, '')) })} />
            <Field label="Units in stock" keyboardType="numeric" value={String(editing.stock ?? 0)} onChangeText={(v) => setEditing({ ...editing, stock: Number(v.replace(/\D/g, '')) })} />
            <Field label="Description" multiline value={editing.description ?? ''} onChangeText={(description) => setEditing({ ...editing, description })} />
            <Row gap={space.sm}>
              <Button title={editing.is_active === false ? 'Hidden from customers' : 'Visible to customers'} size="sm" variant="secondary" onPress={() => setEditing({ ...editing, is_active: editing.is_active === false })} />
            </Row>
            {error ? <Banner tone="danger" message={error} /> : null}
            <Button title="Save bike" onPress={save} loading={busy} />
          </Stack>
        </Card>
      ) : (
        <Button title="Add bike" icon="add" onPress={() => setEditing({ stock: 1, is_active: true })} />
      )}

      {loading ? (
        <Loading />
      ) : data?.length ? (
        data.map((b) => (
          <Card key={b.id} onPress={() => setEditing(b)}>
            <Row gap={space.md}>
              <View style={{ width: 72, height: 54, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.navySoft }}>
                {b.image_path ? <Image source={{ uri: publicImageUrl('bike-images', b.image_path)! }} style={{ flex: 1 }} contentFit="cover" /> : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="heading">{b.name}</T>
                <T variant="caption" color={colors.textMuted}>
                  {naira(b.price)} · {b.stock} in stock
                </T>
              </View>
              <Badge label={b.is_active ? 'Listed' : 'Hidden'} tone={b.is_active ? 'success' : 'neutral'} />
            </Row>
          </Card>
        ))
      ) : (
        <EmptyState icon="bicycle-outline" title="No bikes yet" message="Add the bikes customers can buy." />
      )}
    </Screen>
  );
}
