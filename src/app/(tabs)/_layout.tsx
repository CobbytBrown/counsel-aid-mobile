import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';

import { workspaceQuery } from '@/lib/data';
import { fonts } from '@/lib/theme';
import { useTheme, type ThemePreference } from '@/providers/theme-provider';

const tabs = [
  { name: 'index', title: 'Home', icon: 'home-outline' },
  { name: 'study', title: 'Study', icon: 'book-outline' },
  { name: 'moot', title: 'Moot', icon: 'hammer-outline' },
  { name: 'library', title: 'Library', icon: 'library-outline' },
  { name: 'account', title: 'Account', icon: 'person-circle-outline' },
] as const;

export default function TabLayout() {
  const { colors, setPreference } = useTheme();
  const workspace = useQuery(workspaceQuery());
  const theme = workspace.data?.profile.theme;

  // Apply the saved appearance preference, as the web workspace shell does.
  useEffect(() => {
    if (theme === 'light' || theme === 'dark' || theme === 'system') setPreference(theme as ThemePreference);
  }, [theme, setPreference]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.goldDeep,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fonts.sansMedium, fontSize: 11 },
      }}>
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color, size }) => <Ionicons name={t.icon} color={color as string} size={size} /> }}
        />
      ))}
    </Tabs>
  );
}
