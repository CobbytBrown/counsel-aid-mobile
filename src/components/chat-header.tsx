import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButton, Text } from './ui';
import { useTheme } from '@/providers/theme-provider';

/** In-screen header for chat screens, so keyboard avoidance needs no header offset. */
export function ChatHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
      <IconButton icon="chevron-back" label="Back" color={colors.foreground} size={24} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={{ flex: 1 }}>
        <Text variant="label" numberOfLines={1} style={{ fontSize: 16 }}>{title}</Text>
        {subtitle ? <Text variant="small" numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}
