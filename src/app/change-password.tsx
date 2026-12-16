import { Stack as RouterStack, router } from 'expo-router';
import { useState } from 'react';

import { Banner, Button, Card, Field, Screen, Stack, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { phoneToEmail } from '@/lib/phone';
import { errorMessage, supabase } from '@/lib/supabase';
import { colors } from '@/theme';

export default function ChangePassword() {
  const { profile } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  async function save() {
    setMsg(null);
    if (!profile?.phone) return setMsg({ tone: 'danger', text: 'Please sign in again.' });
    if (next.length < 6) return setMsg({ tone: 'danger', text: 'New password must be at least 6 characters' });
    if (next !== repeat) return setMsg({ tone: 'danger', text: 'The new passwords do not match' });
    if (next === current) return setMsg({ tone: 'danger', text: 'Choose a password different from the current one' });

    setBusy(true);
    // Confirm the current password before changing it.
    const check = await supabase.auth.signInWithPassword({ email: phoneToEmail(profile.phone), password: current });
    if (check.error) {
      setBusy(false);
      return setMsg({ tone: 'danger', text: 'Current password is wrong' });
    }
    const { error } = await supabase.auth.updateUser({ password: next });
    setBusy(false);
    if (error) return setMsg({ tone: 'danger', text: await errorMessage(error) });
    setCurrent('');
    setNext('');
    setRepeat('');
    setMsg({ tone: 'success', text: 'Password changed. Use the new password next time you sign in.' });
  }

  return (
    <Screen edges={[]}>
      <RouterStack.Screen options={{ headerShown: true, title: 'Change password' }} />
      <T color={colors.textMuted}>Enter your current password, then choose a new one of at least 6 characters.</T>
      <Card>
        <Stack>
          <Field label="Current password" secureTextEntry value={current} onChangeText={setCurrent} autoCapitalize="none" />
          <Field label="New password" secureTextEntry value={next} onChangeText={setNext} autoCapitalize="none" />
          <Field label="Repeat new password" secureTextEntry value={repeat} onChangeText={setRepeat} autoCapitalize="none" />
          <Button title="Change password" onPress={save} loading={busy} />
        </Stack>
      </Card>
      {msg ? <Banner tone={msg.tone} message={msg.text} /> : null}
      {msg?.tone === 'success' ? <Button title="Done" variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
    </Screen>
  );
}
