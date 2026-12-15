import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Field, Logo, Screen, Stack, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { isValidNigerianPhone } from '@/lib/phone';
import { colors, space } from '@/theme';

export default function SignUp() {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (name.trim().length < 2) return setError('Enter your full name');
    if (!isValidNigerianPhone(phone)) return setError('Enter a valid Nigerian phone number');
    if (password.length < 6) return setError('Password must be at least 6 characters');
    setBusy(true);
    setError(await signUp(name, phone, password));
    setBusy(false);
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center', gap: space.xl, paddingTop: space.xl }}>
        <View style={{ alignItems: 'center', gap: space.sm }}>
          <Logo size="md" />
          <T variant="title" align="center">
            Create your account
          </T>
          <T color={colors.textMuted} align="center">
            It takes less than a minute.
          </T>
        </View>
        <Stack gap={space.lg}>
          <Field label="Full name" placeholder="e.g. Chinedu Okafor" autoComplete="name" value={name} onChangeText={setName} />
          <Field label="Phone number" placeholder="0803 123 4567" keyboardType="phone-pad" autoComplete="tel" value={phone} onChangeText={setPhone} />
          <Field label="Password" placeholder="At least 6 characters" secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={submit} />
          {error ? <Banner tone="danger" message={error} /> : null}
          <Button title="Create account" onPress={submit} loading={busy} />
          <Button title="I already have an account" variant="ghost" onPress={() => router.back()} />
        </Stack>
      </View>
    </Screen>
  );
}
