import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Empty, ErrorState, Loading, ListRow, Text, Wordmark, type IconName } from '@/components/ui';
import { IconButton } from '@/components/ui';
import { useStartConversation } from '@/hooks/use-start-conversation';
import { deleteConversation, workspaceQuery } from '@/lib/data';
import { counselGreeting } from '@/lib/shared/account-rules';
import { radius, space } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

export default function Home() {
  const { colors } = useTheme();
  const query = useQuery(workspaceQuery());
  const client = useQueryClient();
  const start = useStartConversation();

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  const { profile, conversations, documents } = query.data;

  function remove(id: string) {
    Alert.alert('Delete conversation?', 'This deletes the conversation and its messages.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteConversation(id);
            await client.invalidateQueries({ queryKey: ['workspace'] });
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : 'Please try again.');
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: space.xl, gap: space.lg, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.goldDeep} />}>
        <Wordmark />
        <View style={{ gap: 8, marginTop: 12 }}>
          <Text variant="eyebrow">Your legal workspace</Text>
          <Text variant="title">{counselGreeting(profile.full_name, profile.professional_category)}</Text>
          <Text variant="muted">What brings you here today?</Text>
        </View>
        <View style={{ gap: 12 }}>
          <Feature
            icon="book-outline"
            title="Study & Learn"
            body="Understand legal concepts, explore Ghanaian legislation, study judicial decisions and strengthen your knowledge of the law."
            onPress={start.run}
            busy={start.busy}
          />
          <Feature
            icon="hammer-outline"
            title="Moot Court"
            body="Practise oral advocacy before a simulated Ghanaian bench and receive a written assessment."
            onPress={() => router.push('/moot/new')}
          />
        </View>
        <Text variant="heading" style={{ marginTop: 12 }}>Recent conversations</Text>
        <View>
          {conversations.slice(0, 5).map((c) => (
            <ListRow
              key={c.id}
              icon="chatbubble-outline"
              title={c.title}
              onPress={() => router.push({ pathname: '/study/[id]', params: { id: c.id } })}
              right={<IconButton icon="trash-outline" label="Delete conversation" onPress={() => remove(c.id)} size={17} />}
            />
          ))}
          {!conversations.length && <Empty>No conversations yet.</Empty>}
        </View>
        <Text variant="heading" style={{ marginTop: 12 }}>Recently uploaded documents</Text>
        <View>
          {documents.slice(0, 4).map((d) => (
            <ListRow key={d.id} icon="document-text-outline" title={d.name} onPress={() => router.push('/library')} />
          ))}
          {!documents.length && <Empty>No documents yet.</Empty>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Feature({ icon, title, body, onPress, busy }: { icon: IconName; title: string; body: string; onPress: () => void; busy?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 18, gap: 10, opacity: pressed || busy ? 0.7 : 1 })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Ionicons name={icon} size={26} color={colors.goldDeep} />
        <Ionicons name="arrow-forward" size={20} color={colors.foreground} />
      </View>
      <Text variant="heading">{title}</Text>
      <Text variant="muted">{body}</Text>
    </Pressable>
  );
}
