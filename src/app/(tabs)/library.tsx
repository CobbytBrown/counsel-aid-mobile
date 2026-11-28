import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Empty, ErrorState, Field, IconButton, ListRow, Loading, Segmented, Text } from '@/components/ui';
import { useDocumentText } from '@/hooks/use-document-text';
import { deleteDocument, documentDownloadUrl, knowledgeQuery, searchKnowledge, uploadDocument, workspaceQuery, type UserDocument } from '@/lib/data';
import { validateDocument } from '@/lib/shared/account-rules';
import { space } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

export default function Library() {
  const { colors } = useTheme();
  const [tab, setTab] = useState<'documents' | 'knowledge'>('documents');
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.md }}>
        <Text variant="title">Library</Text>
        <Segmented
          options={[
            { value: 'documents', label: 'My documents' },
            { value: 'knowledge', label: 'Knowledge library' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'documents' ? <Documents /> : <Knowledge />}
    </SafeAreaView>
  );
}

const MIME: Record<string, string> = { pdf: 'application/pdf', txt: 'text/plain', md: 'text/markdown' };

function Documents() {
  const { colors } = useTheme();
  const query = useQuery(workspaceQuery());
  const client = useQueryClient();
  const reader = useDocumentText();
  const [busy, setBusy] = useState<string | null>(null);

  async function upload() {
    const picked = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'text/plain', 'text/markdown', 'text/*'], copyToCacheDirectory: true });
    if (picked.canceled) return;
    const asset = picked.assets[0]!;
    const file = new File(asset.uri);
    try {
      const ext = asset.name.split('.').pop()?.toLowerCase() ?? '';
      const mimeType = MIME[ext] ?? '';
      const size = asset.size ?? file.size;
      validateDocument({ name: asset.name, size, type: mimeType });
      setBusy('Reading document…');
      const bytes = await file.bytes();
      const extractedText = await reader.extract({ name: asset.name, bytes, base64: () => file.base64() });
      setBusy('Uploading privately…');
      await uploadDocument({ name: asset.name, mimeType: mimeType || 'text/plain', size, bytes, extractedText });
      await client.invalidateQueries({ queryKey: ['workspace'] });
      Alert.alert('Document uploaded privately.');
    } catch (e) {
      Alert.alert('Upload failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(null);
      try {
        if (file.exists) file.delete();
      } catch {}
    }
  }

  async function download(doc: UserDocument) {
    try {
      const url = await documentDownloadUrl(doc.storage_path);
      const folder = new Directory(Paths.cache, 'downloads', doc.id);
      if (!folder.exists) folder.create({ intermediates: true });
      const target = new File(folder, doc.name.replace(/[\\/]/g, '_'));
      if (target.exists) target.delete();
      const saved = await File.downloadFileAsync(url, target);
      await Sharing.shareAsync(saved.uri, { mimeType: doc.mime_type, dialogTitle: doc.name });
    } catch (e) {
      Alert.alert('Download failed', e instanceof Error ? e.message : 'Please try again.');
    }
  }

  function remove(doc: UserDocument) {
    Alert.alert('Delete this document?', doc.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDocument(doc);
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : 'Please try again.');
          }
          await client.invalidateQueries({ queryKey: ['workspace'] });
        },
      },
    ]);
  }

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  return (
    <ScrollView
      contentContainerStyle={{ padding: space.xl, gap: space.md, paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.goldDeep} />}>
      {reader.element}
      <Text variant="muted">Private study materials · PDF, TXT or Markdown · up to 10 MB. Attach them to Study questions.</Text>
      <Button title={busy ?? 'Upload document'} icon="cloud-upload-outline" loading={!!busy} onPress={() => void upload()} />
      <View>
        {query.data.documents.map((d) => (
          <ListRow
            key={d.id}
            icon="document-text-outline"
            title={d.name}
            subtitle={`${Math.ceil(d.size_bytes / 1024)} KB · Uploaded material, not verified law`}
            right={
              <View style={{ flexDirection: 'row' }}>
                <IconButton icon="share-outline" label="Download document" size={18} onPress={() => void download(d)} />
                <IconButton icon="trash-outline" label="Delete document" size={18} onPress={() => remove(d)} />
              </View>
            }
          />
        ))}
        {!query.data.documents.length && <Empty>No documents uploaded.</Empty>}
      </View>
    </ScrollView>
  );
}

const kind = (k: string) => k.replace('_', ' ');
const place = (j: string) => (j === 'ghana' ? 'Ghana' : 'International law');

function Knowledge() {
  const { colors } = useTheme();
  const query = useQuery(knowledgeQuery());
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<Awaited<ReturnType<typeof searchKnowledge>> | null>(null);
  const [searching, setSearching] = useState(false);

  async function search() {
    if (term.trim().length < 2) return;
    setSearching(true);
    try {
      setResults(await searchKnowledge(term));
    } catch (e) {
      Alert.alert('Search failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSearching(false);
    }
  }

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.xl, gap: space.md, paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.goldDeep} />}>
      <Text variant="muted">Shared approved materials · Ghana & public international law. Approval is editorial, not a guarantee of current law.</Text>
      <Field placeholder="Search the approved library" value={term} onChangeText={setTerm} returnKeyType="search" onSubmitEditing={() => void search()} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button title="Search" icon="search" size="sm" loading={searching} disabled={term.trim().length < 2} onPress={() => void search()} />
        {results ? <Button title="Clear" variant="ghost" size="sm" onPress={() => { setResults(null); setTerm(''); }} /> : null}
      </View>

      {results ? (
        <View style={{ gap: 10 }}>
          {results.map((r) => (
            <Card key={r.id}>
              <Text variant="heading" style={{ fontSize: 18 }}>{r.title}</Text>
              <Text variant="small">{place(r.jurisdiction)} · {kind(r.source_kind)}</Text>
              <Text variant="muted" numberOfLines={6}>{r.excerpt}</Text>
              {r.source_url ? <Button title="Original source" variant="ghost" size="sm" icon="open-outline" onPress={() => void WebBrowser.openBrowserAsync(r.source_url)} style={{ alignSelf: 'flex-start' }} /> : null}
            </Card>
          ))}
          {!results.length && <Empty>No approved material matched.</Empty>}
        </View>
      ) : (
        <View>
          {query.data.documents.map((d) => (
            <ListRow
              key={d.id}
              icon="library-outline"
              title={d.title}
              subtitle={`${place(d.jurisdiction)} · ${kind(d.source_kind)} · ${d.approved ? 'Approved' : 'Awaiting review'}`}
              onPress={d.source_url ? () => void WebBrowser.openBrowserAsync(d.source_url) : undefined}
            />
          ))}
          {!query.data.documents.length && <Empty>No approved foundation materials yet.</Empty>}
        </View>
      )}
      <Text variant="small">
        {query.data.canEdit
          ? 'You are a knowledge editor. Upload and approve foundation materials from the Counsel Aid web app.'
          : 'Foundation uploads are restricted to authorised knowledge editors. Your private materials stay in My documents.'}
      </Text>
    </ScrollView>
  );
}
