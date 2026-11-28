import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/providers/theme-provider';
import { fonts, radius, space } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type Variant = 'body' | 'muted' | 'small' | 'eyebrow' | 'title' | 'heading' | 'label';

export function Text({ variant = 'body', style, ...props }: TextProps & { variant?: Variant }) {
  const { colors } = useTheme();
  const variants: Record<Variant, TextStyle> = {
    body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: colors.foreground },
    muted: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 22, color: colors.muted },
    small: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted },
    eyebrow: { fontFamily: fonts.sansSemi, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: colors.muted },
    title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.foreground },
    heading: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.foreground },
    label: { fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 20, color: colors.foreground },
  };
  return <RNText {...props} style={[variants[variant], style]} />;
}

export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[{ padding: space.xl, paddingBottom: 48, gap: space.lg }, contentStyle]}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  icon?: IconName;
  variant?: 'primary' | 'outline' | 'ghost' | 'secondary' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, icon, variant = 'primary', size = 'md', loading, disabled, style, ...props }: ButtonProps) {
  const { colors } = useTheme();
  const bg = { primary: colors.primary, secondary: colors.secondary, outline: 'transparent', ghost: 'transparent', destructive: colors.destructive }[variant];
  const fg = { primary: colors.primaryForeground, secondary: colors.foreground, outline: colors.foreground, ghost: colors.foreground, destructive: '#fff' }[variant];
  const pad = { sm: 8, md: 12, lg: 15 }[size];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          paddingVertical: pad,
          paddingHorizontal: size === 'sm' ? 12 : 18,
          borderRadius: radius.md,
          borderWidth: variant === 'outline' ? StyleSheet.hairlineWidth * 2 : 0,
          borderColor: colors.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: off ? 0.5 : pressed ? 0.8 : 1,
          minHeight: 44,
        },
        style,
      ]}
      {...props}>
      {loading ? <ActivityIndicator color={fg} size="small" /> : icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={fg} /> : null}
      <RNText style={{ color: fg, fontFamily: fonts.sansSemi, fontSize: size === 'sm' ? 14 : 16 }}>{title}</RNText>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  disabled,
  color,
  size = 20,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ padding: 8, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 })}>
      <Ionicons name={icon} size={size} color={color ?? colors.muted} />
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: colors.card, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
        style,
      ]}>
      {children}
    </View>
  );
}

export function Field({ label, hint, error, style, ...props }: TextInputProps & { label?: string; hint?: string; error?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text variant="label">{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.muted}
        style={[
          {
            borderWidth: 1,
            borderColor: error ? colors.destructive : colors.border,
            backgroundColor: colors.card,
            color: colors.foreground,
            borderRadius: radius.md,
            paddingHorizontal: 12,
            paddingVertical: 11,
            fontFamily: fonts.sans,
            fontSize: 16,
          },
          props.multiline && { minHeight: 120, textAlignVertical: 'top' },
          style,
        ]}
        {...props}
      />
      {error ? <Text variant="small" style={{ color: colors.destructive }}>{error}</Text> : hint ? <Text variant="small">{hint}</Text> : null}
    </View>
  );
}

/** Row of mutually exclusive choices, used for the web app's segmented buttons. */
export function Segmented<T extends string | number | null>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 9,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: on ? colors.primary : colors.border,
              backgroundColor: on ? colors.primary : colors.card,
            }}>
            <RNText style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: on ? colors.primaryForeground : colors.foreground }}>{o.label}</RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  onPress,
  right,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
      <Pressable
        accessibilityRole={onPress ? 'button' : undefined}
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
        {icon ? <Ionicons name={icon} size={18} color={colors.goldDeep} /> : null}
        <View style={{ flex: 1 }}>
          <Text variant="label" numberOfLines={1}>{title}</Text>
          {subtitle ? <Text variant="small" numberOfLines={2}>{subtitle}</Text> : null}
        </View>
      </Pressable>
      {right}
    </View>
  );
}

export function Empty({ children }: { children: string }) {
  return <Text variant="muted" style={{ paddingVertical: 16 }}>{children}</Text>;
}

export function Loading() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.background }}>
      <ActivityIndicator color={colors.goldDeep} />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ padding: 24, gap: 12 }}>
      <Text variant="muted">{message}</Text>
      {onRetry ? <Button title="Try again" variant="outline" onPress={onRetry} style={{ alignSelf: 'flex-start' }} /> : null}
    </View>
  );
}

/** Typographic wordmark; the web logo images were hosted on Lovable and are not in the repo. */
export function Wordmark() {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons name="scale-outline" size={22} color={colors.goldDeep} />
      <RNText style={{ fontFamily: fonts.displaySemi, fontSize: 22, color: colors.foreground }}>Counsel Aid</RNText>
    </View>
  );
}
