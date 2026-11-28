import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PromptDialog } from '@/components/prompt-dialog';
import { Button, Empty, ErrorState, Field, IconButton, ListRow, Loading, Text } from '@/components/ui';
import { useStartConversation } from '@/hooks/use-start-conversation';
import { deleteConversation, renameConversation, workspaceQuery } from '@/lib/data';
import { space } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

const prompts = [
  'What is constitutional supremacy under the 1992 Constitution?',
  'Explain the importance of judicial review.',
  'Help me prepare for my constitutional law examination.',
];

/** Study & Learn: research history plus a new-conversation entry point. */
export default function Study() {
  const { colors } = useTheme();
  const query = useQuery(workspaceQuery());
  const client = useQueryClient();
  const start = useStartConversation();
  const [search, setSearch] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const list = useMemo(
    () => (query.data?.conversations ?? []).filter((c) => c.title.toLowerCase().includes(search.trim().toLowerCase())),
    [query.data, search],
  );

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;

  function manage(id: string, title: string) {
    Alert.alert(title, undefined, [
      { text: 'Rename', onPress: () => setRenaming({ id, title }) },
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
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={list}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: space.xl, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.goldDeep} />}
        ListHeaderComponent={
          <View style={{ gap: space.lg, marginBottom: space.lg }}>
            <Text variant="eyebrow">Study & Learn</Text>
            <Text variant="title">How can I help you understand Ghanaian law?</Text>
            <View>
              {prompts.map((p) => (
                <Text key={p} variant="muted" style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}>{p}</Text>
              ))}
            </View>
            <Button title="Start a conversation" icon="add" loading={start.busy} onPress={start.run} />
            <Text variant="small">Legal authorities require source verification. Uploaded materials are not independently verified law.</Text>
            <Text variant="heading" style={{ marginTop: 8 }}>Research history</Text>
            {query.data.conversations.length > 5 ? <Field placeholder="Search conversations" value={search} onChangeText={setSearch} /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <ListRow
            icon="chatbubble-outline"
            title={item.title}
            subtitle={new Date(item.updated_at).toLocaleDateString()}
            onPress={() => router.push({ pathname: '/study/[id]', params: { id: item.id } })}
            right={<IconButton icon="ellipsis-horizontal" label="Manage conversation" onPress={() => manage(item.id, item.title)} />}
          />
        )}
        ListEmptyComponent={<Empty>{search ? 'No matching conversations.' : 'No conversations yet.'}</Empty>}
      />
      <PromptDialog
        key={renaming?.id ?? 'closed'}
        visible={!!renaming}
        title="Rename conversation"
        initialValue={renaming?.title}
        maxLength={200}
        onCancel={() => setRenaming(null)}
        onConfirm={async (value) => {
          if (!renaming) return;
          try {
            await renameConversation(renaming.id, value);
            await client.invalidateQueries({ queryKey: ['workspace'] });
            setRenaming(null);
          } catch (e) {
            Alert.alert('Could not rename', e instanceof Error ? e.message : 'Please try again.');
          }
        }}
      />
    </SafeAreaView>
  );
}
