import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Field, Logo, Screen, Stack, T } from '@/components/ui';
import { colors, space } from '@/theme';

/** Public page: anyone with a tracking code can follow a parcel, no login needed. */
export default function TrackSearch() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  function go() {
    const clean = code.trim().toUpperCase();
    if (clean.length < 6) return setError('Enter the tracking code from your sender, e.g. SKX4F7K2Q');
    router.push(`/track/${clean}`);
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ maxWidth: 480, width: '100%', alignSelf: 'center', gap: space.xl, paddingTop: space.xxl }}>
        <View style={{ alignItems: 'center', gap: space.md }}>
          <Logo size="md" />
          <T variant="title" align="center">
            Track your parcel
          </T>
          <T color={colors.textMuted} align="center">
            Enter the tracking code you received from the sender.
          </T>
        </View>
        <Stack>
          <Field label="Tracking code" placeholder="SKX4F7K2Q" autoCapitalize="characters" value={code} onChangeText={(v) => { setCode(v); setError(null); }} onSubmitEditing={go} />
          {error ? <Banner tone="danger" message={error} /> : null}
          <Button title="Track" icon="search" onPress={go} />
          <Link href="/" asChild>
            <Button title="Go to the SK Xpress app" variant="ghost" />
          </Link>
        </Stack>
      </View>
    </Screen>
  );
}
