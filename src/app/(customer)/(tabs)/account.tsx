import * as Linking from 'expo-linking';
import { router } from 'expo-router';

import { Button, Card, Divider, KeyValue, Screen, Stack, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { openGuide } from '@/lib/links';
import { displayPhone } from '@/lib/phone';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@/lib/use-query';
import { colors } from '@/theme';

export default function Account() {
  const { profile, signOut } = useAuth();

  const { data: support } = useQuery(async () => {
    const { data, error } = await supabase.from('app_settings').select('key, value').in('key', ['support_phone', 'support_whatsapp']);
    const map = Object.fromEntries((data ?? []).map((r) => [r.key, String(r.value ?? '')]));
    return { data: { phone: map.support_phone ?? '', whatsapp: map.support_whatsapp ?? '' }, error };
  });

  return (
    <Screen>
      <T variant="display">Account</T>
      <Card>
        <Stack>
          <KeyValue label="Name" value={profile?.full_name ?? ''} />
          <Divider />
          <KeyValue label="Phone" value={displayPhone(profile?.phone)} />
        </Stack>
      </Card>

      <T variant="heading">Need help?</T>
      <Stack gap={10}>
        {support?.phone ? <Button title="Call SK Xpress" variant="secondary" icon="call-outline" onPress={() => Linking.openURL(`tel:${support.phone}`)} /> : null}
        {support?.whatsapp ? (
          <Button title="Chat on WhatsApp" variant="secondary" icon="logo-whatsapp" onPress={() => Linking.openURL(`https://wa.me/${support.whatsapp}`)} />
        ) : null}
        {!support?.phone && !support?.whatsapp ? (
          <T color={colors.textMuted}>Support contacts will appear here once the office adds them.</T>
        ) : null}
      </Stack>

      <Button title="How to use the app" variant="secondary" icon="book-outline" onPress={() => openGuide('c-start')} />
      <Button title="Change password" variant="secondary" icon="key-outline" onPress={() => router.push('/change-password')} />
      <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={signOut} />
    </Screen>
  );
}
