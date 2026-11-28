import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { createConversation } from '@/lib/data';

/** Creates a new persisted conversation and opens it, like the web "New conversation" action. */
export function useStartConversation() {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      const thread = await createConversation();
      await client.invalidateQueries({ queryKey: ['workspace'] });
      router.push({ pathname: '/study/[id]', params: { id: thread.id } });
    } catch (e) {
      Alert.alert('Could not open conversation', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return { run, busy };
}
