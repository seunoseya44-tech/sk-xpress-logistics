import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Field, Logo, Screen, Stack, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { isValidNigerianPhone } from '@/lib/phone';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, space } from '@/theme';

export default function SignIn() {
  const { signIn } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!isValidNigerianPhone(phone)) return setError('Enter a valid Nigerian phone number');
    if (!password) return setError('Enter your password');
    setBusy(true);
    setError(await signIn(phone, password));
    setBusy(false);
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center', gap: space.xl, paddingTop: space.xxl }}>
        <View style={{ alignItems: 'center', gap: space.md }}>
          <Logo size="lg" />
          <T color={colors.textMuted} align="center">
            Book deliveries, buy bikes and pay remittance or hire purchase in one place.
          </T>
        </View>

        {!isSupabaseConfigured ? <Banner tone="warning" message="Backend not configured: add your Supabase keys to .env" /> : null}

        <Stack gap={space.lg}>
          <Field label="Phone number" placeholder="0803 123 4567" keyboardType="phone-pad" autoComplete="tel" value={phone} onChangeText={setPhone} />
          <Field label="Password" placeholder="Your password" secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={submit} />
          {error ? <Banner tone="danger" message={error} /> : null}
          <Button title="Sign in" onPress={submit} loading={busy} />
          <T variant="caption" color={colors.textMuted} align="center">
            Got a bike from SK Xpress? Use the phone number and password our office gave you.
          </T>
        </Stack>

        <Stack gap={space.sm}>
          <Link href="/sign-up" asChild>
            <Button title="Create an account" variant="secondary" />
          </Link>
          <Button title="Track a parcel" variant="ghost" icon="search" onPress={() => router.push('/track')} />
        </Stack>
      </View>
    </Screen>
  );
}
