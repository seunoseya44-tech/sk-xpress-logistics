import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import type { Tone } from '@/lib/status';
import { colors, MAX_WIDTH, radius, shadow, space, type } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: Edge[];
  refreshing?: boolean;
  onRefresh?: () => void;
  footer?: ReactNode;
};

export function Screen({ children, scroll = true, padded = true, edges = ['top'], refreshing, onRefresh, footer }: ScreenProps) {
  const inner = <View style={[styles.content, padded && styles.padded]}>{children}</View>;
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined
          }>
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function Row({ children, gap = space.sm, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Stack({ children, gap = space.md, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap }, style]}>{children}</View>;
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

type Variant = keyof typeof type;

export function T({
  children,
  variant = 'body',
  color = colors.text,
  align,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  variant?: Variant;
  color?: string;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  return (
    <Text numberOfLines={numberOfLines} style={[type[variant], { color, textAlign: align }, style]}>
      {children}
    </Text>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
      <T variant="heading">{title}</T>
      {action}
    </Row>
  );
}

// ---------------------------------------------------------------------------
// Brand
// ---------------------------------------------------------------------------

export function Logo({ size = 'md', mark = false }: { size?: 'sm' | 'md' | 'lg'; mark?: boolean }) {
  const width = { sm: 120, md: 180, lg: 240 }[size];
  if (mark) {
    return (
      <Image
        source={require('@/assets/brand/logo-mark.png')}
        style={{ width: width * 0.45, height: width * 0.3 }}
        contentFit="contain"
      />
    );
  }
  return (
    <Image
      source={require('@/assets/brand/logo-wordmark.png')}
      style={{ width, height: width * 0.235 }}
      contentFit="contain"
      accessibilityLabel="SK Xpress Logistics"
    />
  );
}

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  size?: 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, size = 'md', style }: ButtonProps) {
  const palette = {
    primary: { bg: colors.primary, pressed: colors.primaryPressed, fg: colors.white, border: colors.primary },
    secondary: { bg: colors.surface, pressed: colors.bg, fg: colors.navy, border: colors.border },
    ghost: { bg: 'transparent', pressed: colors.primarySoft, fg: colors.primary, border: 'transparent' },
    danger: { bg: colors.dangerSoft, pressed: '#F8D9D6', fg: colors.danger, border: colors.dangerSoft },
  }[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        size === 'sm' && styles.buttonSm,
        { backgroundColor: pressed ? palette.pressed : palette.bg, borderColor: palette.border },
        isDisabled && { opacity: 0.55 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <Row gap={space.sm}>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={palette.fg} /> : null}
          <Text style={[size === 'sm' ? type.label : styles.buttonText, { color: palette.fg }]}>{title}</Text>
        </Row>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string | null; hint?: string; prefix?: string };

export function Field({ label, error, hint, prefix, style, ...input }: FieldProps) {
  return (
    <View style={{ gap: 6 }}>
      <T variant="label" color={colors.textMuted}>
        {label}
      </T>
      <View style={[styles.inputWrap, error ? { borderColor: colors.danger } : null]}>
        {prefix ? <T color={colors.textMuted}>{prefix}</T> : null}
        <TextInput placeholderTextColor={colors.textFaint} style={[styles.input, style]} {...input} />
      </View>
      {error ? (
        <T variant="caption" color={colors.danger}>
          {error}
        </T>
      ) : hint ? (
        <T variant="caption" color={colors.textFaint}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** Pill selector for a small set of options. */
export function Choice<V extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: { value: V; label: string }[];
  value: V | null;
  onChange: (v: V) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <T variant="label" color={colors.textMuted}>
          {label}
        </T>
      ) : null}
      <View style={styles.choiceWrap}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              style={[styles.choice, active && styles.choiceActive]}>
              <T variant="label" color={active ? colors.primary : colors.text}>
                {o.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

const toneColors: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: colors.bg, fg: colors.textMuted },
  info: { bg: colors.infoSoft, fg: colors.info },
  success: { bg: colors.successSoft, fg: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
  brand: { bg: colors.primarySoft, fg: colors.primary },
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const c = toneColors[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[type.caption, { color: c.fg, fontWeight: '600' }]}>{label}</Text>
    </View>
  );
}

export function IconBubble({ name, tone = 'brand', size = 44 }: { name: IconName; tone?: Tone; size?: number }) {
  const c = toneColors[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size * 0.5} color={c.fg} />
    </View>
  );
}

export function ListRow({
  title,
  subtitle,
  right,
  icon,
  onPress,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  icon?: IconName;
  onPress?: () => void;
}) {
  return (
    <Card onPress={onPress} style={{ paddingVertical: space.md }}>
      <Row gap={space.md}>
        {icon ? <IconBubble name={icon} size={40} /> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="heading" numberOfLines={1}>
            {title}
          </T>
          {subtitle ? (
            <T variant="caption" color={colors.textMuted} numberOfLines={2}>
              {subtitle}
            </T>
          ) : null}
        </View>
        {right}
        {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textFaint} /> : null}
      </Row>
    </Card>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={space.lg}>
      <T variant="label" color={colors.textMuted}>
        {label}
      </T>
      {typeof value === 'string' || typeof value === 'number' ? (
        <T style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
      ) : (
        value
      )}
    </Row>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

export function EmptyState({ icon, title, message, action }: { icon: IconName; title: string; message?: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <IconBubble name={icon} tone="neutral" size={56} />
      <T variant="heading" align="center">
        {title}
      </T>
      {message ? (
        <T color={colors.textMuted} align="center">
          {message}
        </T>
      ) : null}
      {action}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.empty}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

export function Banner({ tone = 'info', message }: { tone?: Tone; message: string }) {
  const c = toneColors[tone];
  return (
    <View style={[styles.banner, { backgroundColor: c.bg }]}>
      <T variant="label" color={c.fg}>
        {message}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { flexGrow: 1 },
  content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space.lg },
  padded: { padding: space.lg },
  footer: {
    padding: space.lg,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  button: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: space.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  buttonSm: { minHeight: 38, paddingHorizontal: space.md, borderRadius: radius.sm },
  buttonText: { fontSize: 16, fontWeight: '700' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  input: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: space.md },
  choiceWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  choice: {
    paddingHorizontal: space.md,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  choiceActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow,
  },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  empty: { alignItems: 'center', justifyContent: 'center', gap: space.md, paddingVertical: space.xxl, paddingHorizontal: space.xl },
  banner: { padding: space.md, borderRadius: radius.md },
});
