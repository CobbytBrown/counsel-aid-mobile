import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Button, Card, Field, Screen, Text, Wordmark } from '@/components/ui';
import { config } from '@/lib/config';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';

export default function SignIn() {
  const { session, signOut } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setMessage(error.message);
    setBusy(false);
  }

  async function resend() {
    const target = session?.user.email ?? email.trim();
    if (!target) return;
    setBusy(true);
    const r = await supabase.auth.resend({ type: 'signup', email: target, options: { emailRedirectTo: config.apiUrl } });
    setMessage(r.error?.message ?? 'Verification email sent. Please check your inbox.');
    setBusy(false);
  }

  // Signed in but not yet verified: the workspace stays locked, as on the web.
  if (session && !session.user.email_confirmed_at) {
    return (
      <Screen>
        <Wordmark />
        <Text variant="title" style={{ marginTop: 24 }}>Verify your email</Text>
        <Text variant="muted">We sent a verification link to {session.user.email}. Open it, then sign in again.</Text>
        {message ? <Text variant="muted">{message}</Text> : null}
        <Button title="Resend verification email" variant="outline" loading={busy} onPress={resend} />
        <Button title="Back to sign in" variant="ghost" onPress={() => void signOut()} />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen contentStyle={{ paddingTop: 56 }}>
        <Wordmark />
        <View style={{ gap: 8, marginTop: 28 }}>
          <Text variant="eyebrow">Ghanaian legal research workspace</Text>
          <Text variant="title">Welcome back, Counsel.</Text>
          <Text variant="muted">Sign in to continue your study, case preparation and moot practice.</Text>
        </View>
        <Card style={{ gap: 14, marginTop: 8 }}>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={submit} />
          {message ? <Text variant="small" style={{ color: colors.destructive }}>{message}</Text> : null}
          <Button title="Sign in" loading={busy} disabled={!email || !password} onPress={submit} />
          <Link href="/forgot-password" style={{ alignSelf: 'center', padding: 6 }}>
            <Text variant="small" style={{ textDecorationLine: 'underline' }}>Forgot your password?</Text>
          </Link>
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          <Text variant="muted">New to Counsel Aid?</Text>
          <Link href="/sign-up">
            <Text variant="muted" style={{ color: colors.goldDeep, textDecorationLine: 'underline' }}>Create an account</Text>
          </Link>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
