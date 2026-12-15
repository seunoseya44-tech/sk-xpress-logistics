import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { dateTime } from '@/lib/format';
import { DELIVERY_FLOW, deliveryStatus } from '@/lib/status';
import type { DeliveryStatus } from '@/lib/types';
import { colors, space } from '@/theme';

import { T } from './ui';

/** Vertical progress through the delivery stages with timestamps. */
export function StatusTimeline({ status, events }: { status: DeliveryStatus; events: { status: string; at: string }[] }) {
  if (status === 'cancelled') {
    return <T color={colors.textMuted}>This delivery was cancelled.</T>;
  }
  const currentIndex = DELIVERY_FLOW.indexOf(status);
  const timeFor = (s: string) => [...events].reverse().find((e) => e.status === s)?.at;

  return (
    <View>
      {DELIVERY_FLOW.map((step, i) => {
        const done = i <= currentIndex;
        const isLast = i === DELIVERY_FLOW.length - 1;
        const at = timeFor(step);
        return (
          <View key={step} style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ alignItems: 'center', width: 24 }}>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: done ? colors.primary : colors.surface,
                  borderWidth: 2,
                  borderColor: done ? colors.primary : colors.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                {done ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
              </View>
              {!isLast ? <View style={{ width: 2, flex: 1, minHeight: 24, backgroundColor: i < currentIndex ? colors.primary : colors.border }} /> : null}
            </View>
            <View style={{ paddingBottom: isLast ? 0 : space.lg, gap: 2 }}>
              <T variant="heading" color={done ? colors.text : colors.textFaint}>
                {deliveryStatus[step].label}
              </T>
              {at && done ? (
                <T variant="caption" color={colors.textMuted}>
                  {dateTime(at)}
                </T>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
