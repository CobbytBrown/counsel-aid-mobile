import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button, ErrorState, Field, Loading, Screen, Segmented, Text } from '@/components/ui';
import { updateProfile, workspaceQuery, type Profile } from '@/lib/data';
import { passwordSchema, profileSchema } from '@/lib/shared/account-rules';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { useTheme, type ThemePreference } from '@/providers/theme-provider';

export default function Account() {
  const query = useQuery(workspaceQuery());
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  return <AccountForm key={query.data.profile.id} profile={query.data.profile} />;
}

function AccountForm({ profile: initial }: { profile: Profile }) {
  const { session, signOut } = useAuth();
  const { setPreference } = useTheme();
  const client = useQueryClient();
  const [profile, setProfile] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [changing, setChanging] = useState(false);

  async function save() {
    const parsed = profileSchema.safeParse(profile);
    if (!parsed.success) {
      Alert.alert('Check your details', parsed.error.issues[0]?.message ?? 'Some details are invalid.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile(parsed.data);
      setPreference(parsed.data.theme);
      await client.invalidateQueries({ queryKey: ['workspace'] });
      Alert.alert('Profile saved.');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function changePassword() {
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      Alert.alert('Choose a stronger password', parsed.error.issues[0]?.message ?? 'Password is invalid.');
      return;
    }
    setChanging(true);
    const r = await supabase.auth.updateUser({ password, current_password: current } as Parameters<typeof supabase.auth.updateUser>[0]);
    setChanging(false);
    if (r.error) {
      Alert.alert('Could not change password', r.error.message);
      return;
    }
    setCurrent('');
    setPassword('');
    Alert.alert('Password updated.');
  }

  return (
    <Screen>
      <Text variant="title">Profile & settings</Text>
      <Text variant="muted">{session?.user.email}</Text>
      <Field label="Full name" value={profile.full_name} maxLength={100} onChangeText={(v) => setProfile({ ...profile, full_name: v })} />
      <Text variant="label">Professional category</Text>
      <Segmented
        options={[
          { value: 'law_student', label: 'Law student' },
          { value: 'lawyer', label: 'Lawyer' },
        ]}
        value={profile.professional_category}
        onChange={(v) => setProfile({ ...profile, professional_category: v })}
      />
      <Field label="Law firm or institution" value={profile.institution} maxLength={200} onChangeText={(v) => setProfile({ ...profile, institution: v })} />
      <Text variant="label">Appearance</Text>
      <Segmented<ThemePreference>
        options={[
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
        value={profile.theme as ThemePreference}
        onChange={(v) => setProfile({ ...profile, theme: v })}
      />
      <Button title="Save changes" loading={saving} onPress={() => void save()} />

      <View style={{ height: 16 }} />
      <Text variant="heading">Change password</Text>
      <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" hint="At least 10 characters with upper case, lower case and a number." />
      <Button title="Update password" variant="outline" loading={changing} disabled={!current || !password} onPress={() => void changePassword()} />

      <View style={{ height: 16 }} />
      <Button
        title="Sign out"
        icon="log-out-outline"
        variant="ghost"
        onPress={() =>
          Alert.alert('Sign out?', undefined, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
          ])
        }
      />
      <Text variant="small" style={{ textAlign: 'center' }}>Legal assistance is not a substitute for professional judgement.</Text>
    </Screen>
  );
}
