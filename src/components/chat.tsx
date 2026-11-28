import { Ionicons } from '@expo/vector-icons';
import type { UIMessage } from 'ai';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Markdown } from './markdown';
import { Text, type IconName } from './ui';
import { fonts, radius } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

export function messageText(message: UIMessage) {
  return message.parts
    .filter((p) => p.type === 'text')
    .map((p) => (p as { text: string }).text)
    .join('\n');
}

/** One chat message. User turns are filled bubbles; assistant turns are full-width prose. */
export function MessageBubble({
  message,
  assistantLabel,
  accent,
  children,
}: {
  message: UIMessage;
  assistantLabel?: string;
  /** Gold rule on the left of assistant turns (used for the Bench). */
  accent?: boolean;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  if (message.role === 'user') {
    return (
      <View style={{ alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: colors.primary, borderRadius: radius.lg, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10 }}>
        <Text style={{ color: colors.primaryForeground }}>{messageText(message)}</Text>
      </View>
    );
  }
  return (
    <View style={[{ gap: 6 }, accent && { borderLeftWidth: 2, borderLeftColor: colors.goldDeep, paddingLeft: 12 }]}>
      {assistantLabel ? <Text variant="eyebrow">{assistantLabel}</Text> : null}
      {message.parts.map((part, i) => {
        if (part.type === 'text') return <Markdown key={i}>{part.text}</Markdown>;
        if (part.type === 'reasoning' && part.text.trim()) return <Reasoning key={i} text={part.text} />;
        if (part.type === 'source-url')
          return (
            <Text key={i} variant="small" style={{ color: colors.goldDeep, textDecorationLine: 'underline' }}>
              {part.title || part.url}
            </Text>
          );
        return null;
      })}
      {children}
    </View>
  );
}

function Reasoning({ text }: { text: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 }}>
        <Ionicons name="bulb-outline" size={14} color={colors.muted} />
        <Text variant="small">{open ? 'Hide reasoning' : 'Show reasoning'}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={colors.muted} />
      </Pressable>
      {open ? <Text variant="muted" style={{ borderLeftWidth: 1, borderLeftColor: colors.border, paddingLeft: 10 }}>{text}</Text> : null}
    </View>
  );
}

/** Pulsing status line, the mobile counterpart of the web Shimmer. */
export function Thinking({ label }: { label: string }) {
  const [opacity] = useState(() => new Animated.Value(0.4));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.View style={{ opacity }}>
      <Text variant="muted">{label}</Text>
    </Animated.View>
  );
}

export function MessageAction({ icon, label, onPress, disabled, active }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; active?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ padding: 6, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}>
      <Ionicons name={icon} size={17} color={active ? colors.goldDeep : colors.muted} />
    </Pressable>
  );
}

/** Text input with send/stop, plus a slot for leading tools (attach, microphone). */
export function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  busy,
  placeholder,
  maxLength,
  tools,
  status,
  disabled,
}: {
  value: string;
  onChange: (text: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  busy: boolean;
  placeholder: string;
  maxLength: number;
  tools?: ReactNode;
  status?: string;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const canSend = !busy && !!value.trim() && !disabled;
  return (
    <View style={{ borderWidth: StyleSheet.hairlineWidth * 2, borderColor: colors.border, backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6 }}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline
        maxLength={maxLength}
        editable={!disabled}
        accessibilityLabel={placeholder}
        style={{ maxHeight: 140, minHeight: 40, color: colors.foreground, fontFamily: fonts.sans, fontSize: 16, paddingVertical: 4 }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
        {tools}
        <Text variant="small" style={{ flex: 1, marginLeft: 4 }} numberOfLines={1}>
          {status}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={busy ? 'Stop response' : 'Send'}
          disabled={!busy && !canSend}
          onPress={busy ? onStop : onSubmit}
          style={({ pressed }) => ({
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: busy || canSend ? colors.primary : colors.secondary,
            opacity: pressed ? 0.8 : 1,
          })}>
          <Ionicons name={busy ? 'stop' : 'arrow-up'} size={18} color={busy || canSend ? colors.primaryForeground : colors.muted} />
        </Pressable>
      </View>
    </View>
  );
}

export function MicButton({ recording, transcribing, onPress, disabled }: { recording: boolean; transcribing: boolean; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  if (transcribing) return <ActivityIndicator style={{ padding: 8 }} color={colors.muted} />;
  return (
    <MessageAction
      icon={recording ? 'stop-circle' : 'mic-outline'}
      label={recording ? 'Stop recording' : 'Start recording'}
      active={recording}
      disabled={disabled}
      onPress={onPress}
    />
  );
}
