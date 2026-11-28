import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Alert, FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Empty, ErrorState, IconButton, ListRow, Loading, Text } from '@/components/ui';
import { deleteMoot, mootsQuery } from '@/lib/data';
import { COURTS, type Court } from '@/lib/shared/moot-rules';
import { space } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

export default function Moot() {
  const { colors } = useTheme();
  const query = useQuery(mootsQuery());
  const client = useQueryClient();
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;

  function remove(id: string) {
    Alert.alert('Delete hearing?', 'This deletes the hearing and its assessment.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMoot(id);
            await client.invalidateQueries({ queryKey: ['moots'] });
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : 'Please try again.');
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={query.data}
        keyExtractor={(s) => s.id}
        contentContainerStyle={{ padding: space.xl, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.goldDeep} />}
        ListHeaderComponent={
          <View style={{ gap: space.lg, marginBottom: space.lg }}>
            <Text variant="eyebrow">Moot Court</Text>
            <Text variant="title">Practise your arguments before the Bench.</Text>
            <Text variant="muted">Choose a problem, the court and your party. The Bench will question you one point at a time, and you’ll receive a written assessment when you conclude.</Text>
            <Button title="Enter the courtroom" icon="hammer-outline" onPress={() => router.push('/moot/new')} />
            <Text variant="heading" style={{ marginTop: 8 }}>Your hearings</Text>
          </View>
        }
        renderItem={({ item }) => (
          <ListRow
            icon="hammer-outline"
            title={item.title}
            subtitle={`${COURTS[item.court as Court]?.label ?? item.court} · Counsel for the ${item.side} · ${item.status === 'completed' ? 'Assessed' : 'In progress'}`}
            onPress={() => router.push({ pathname: '/moot/[id]', params: { id: item.id } })}
            right={<IconButton icon="trash-outline" label="Delete hearing" size={17} onPress={() => remove(item.id)} />}
          />
        )}
        ListEmptyComponent={<Empty>No hearings yet.</Empty>}
      />
    </SafeAreaView>
  );
}
