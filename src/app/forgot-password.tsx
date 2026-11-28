import { useState } from 'react';

import { Button, Field, Screen, Text } from '@/components/ui';
import { config } from '@/lib/config';
import { supabase } from '@/lib/supabase';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    // The reset link opens the web app's reset page, where the new password is set.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${config.apiUrl}/reset-password` });
    setMessage(error ? error.message : 'If an account exists for that email, a reset link is on its way.');
    setBusy(false);
  }

  return (
    <Screen edges={[]}>
      <Text variant="muted">Enter your account email. We’ll send a link to set a new password.</Text>
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      {message ? <Text variant="muted">{message}</Text> : null}
      <Button title="Send reset link" loading={busy} disabled={!email.trim()} onPress={submit} />
    </Screen>
  );
}
