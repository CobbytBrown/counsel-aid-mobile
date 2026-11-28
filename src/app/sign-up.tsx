import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Field, Screen, Segmented, Text } from '@/components/ui';
import { config } from '@/lib/config';
import { registrationSchema } from '@/lib/shared/account-rules';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/providers/theme-provider';

type Form = { full_name: string; professional_category: 'law_student' | 'lawyer'; institution: string; email: string; password: string; confirmPassword: string };

export default function SignUp() {
  const { colors } = useTheme();
  const [form, setForm] = useState<Form>({ full_name: '', professional_category: 'law_student', institution: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof Form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function submit() {
    setMessage(null);
    const parsed = registrationSchema.safeParse(form);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof Form] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    const v = parsed.data;
    const { error } = await supabase.auth.signUp({
      email: v.email,
      password: v.password,
      // The verification link opens the web app, which confirms the address; then sign in here.
      options: { emailRedirectTo: config.apiUrl, data: { full_name: v.full_name, professional_category: v.professional_category, institution: v.institution } },
    });
    setBusy(false);
    if (error) setMessage(error.message);
    else setDone(true);
  }

  if (done) {
    return (
      <Screen edges={[]}>
        <Text variant="title">Check your inbox</Text>
        <Text variant="muted">We sent a verification link to {form.email}. Open it, then return here and sign in.</Text>
        <Button title="Go to sign in" onPress={() => router.replace('/sign-in')} />
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <Text variant="muted">Create your Counsel Aid account to save conversations, documents and hearings.</Text>
      <Field label="Full name" value={form.full_name} onChangeText={set('full_name')} autoComplete="name" error={errors.full_name} />
      <Text variant="label">Professional category</Text>
      <Segmented
        options={[
          { value: 'law_student', label: 'Law student' },
          { value: 'lawyer', label: 'Lawyer' },
        ]}
        value={form.professional_category}
        onChange={(v) => setForm((f) => ({ ...f, professional_category: v }))}
      />
      <Field label="Law firm or institution" value={form.institution} onChangeText={set('institution')} error={errors.institution} />
      <Field label="Email" value={form.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" autoComplete="email" error={errors.email} />
      <Field label="Password" value={form.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" hint="At least 10 characters with upper case, lower case and a number." error={errors.password} />
      <Field label="Confirm password" value={form.confirmPassword} onChangeText={set('confirmPassword')} secureTextEntry autoComplete="new-password" error={errors.confirmPassword} />
      {message ? <Text variant="small" style={{ color: colors.destructive }}>{message}</Text> : null}
      <Button title="Create account" loading={busy} onPress={submit} />
    </Screen>
  );
}
