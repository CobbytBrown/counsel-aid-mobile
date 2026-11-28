import { useChat } from '@ai-sdk/react';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DefaultChatTransport, type UIMessage } from 'ai';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChatHeader } from '@/components/chat-header';
import { Composer, MessageAction, MessageBubble, MicButton, Thinking, messageText } from '@/components/chat';
import { Button, ErrorState, Loading, Text } from '@/components/ui';
import { useDictation, useSpeech } from '@/hooks/use-voice';
import { apiUrl, bearerHeaders, streamingFetch } from '@/lib/api';
import { conversationQuery, saveResponse, workspaceQuery, type UserDocument } from '@/lib/data';
import { fonts, radius, space } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

export default function StudyThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery(conversationQuery(id));
  const { colors } = useTheme();
  if (query.isPending) return <Loading />;
  if (query.isError)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ChatHeader title="Study & Learn" />
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      </SafeAreaView>
    );
  // Keyed by conversation so each history stays separate, like the web route-derived IDs.
  return <StudyThread key={id} threadId={id} title={query.data.thread.title} initial={query.data.messages} />;
}

function StudyThread({ threadId, title, initial }: { threadId: string; title: string; initial: UIMessage[] }) {
  const { colors } = useTheme();
  const client = useQueryClient();
  const workspace = useQuery(workspaceQuery());
  const [text, setText] = useState('');
  const [documentIds, setDocumentIds] = useState<string[]>([]);
  const [webSearch, setWebSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [picking, setPicking] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const dictation = useDictation();
  const speech = useSpeech();

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: apiUrl('/api/study-chat'),
        fetch: streamingFetch,
        headers: bearerHeaders,
        body: { conversationId: threadId },
      }),
    [threadId],
  );
  // Attachments and web search are chosen per question, so they travel with each request.
  const requestBody = () => ({ body: { documentIds, webSearch, searchQuery } });

  const { messages, sendMessage, status, error, stop, regenerate } = useChat({
    id: threadId,
    messages: initial,
    transport,
    onFinish: () => {
      void client.invalidateQueries({ queryKey: ['workspace'] });
      void client.invalidateQueries({ queryKey: ['conversation', threadId] });
    },
  });
  const busy = status === 'submitted' || status === 'streaming';

  async function submit() {
    if (!text.trim() || busy) return;
    if (webSearch && !searchQuery.trim()) {
      Alert.alert('Search terms needed', 'Enter non-confidential public legal search terms, or turn web search off.');
      return;
    }
    const value = text;
    setText('');
    await sendMessage({ text: value }, requestBody());
  }

  async function toggleRecording() {
    try {
      if (dictation.recording) {
        const said = await dictation.stop();
        setText((t) => (t ? `${t} ${said}` : said));
      } else {
        Alert.alert('Record your question?', 'Your recording is sent for transcription, then discarded.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Record', onPress: () => void dictation.start().catch((e) => Alert.alert('Microphone unavailable', e instanceof Error ? e.message : 'You can type instead.')) },
        ]);
      }
    } catch (e) {
      Alert.alert('Transcription failed', e instanceof Error ? e.message : 'You can type instead.');
    }
  }

  async function save(id: string) {
    try {
      await saveResponse(threadId, id);
      Alert.alert('Response saved.');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Please try again.');
    }
  }

  const documents = workspace.data?.documents ?? [];
  const last = messages.at(-1);
  const statusLine = dictation.recording
    ? 'Recording… tap stop when done'
    : dictation.transcribing
      ? 'Transcribing…'
      : documentIds.length
        ? `${documentIds.length} document${documentIds.length > 1 ? 's' : ''} attached`
        : '';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <ChatHeader title={messages.length ? (title === 'New conversation' && messages[0] ? messageText(messages[0]).slice(0, 80) : title) : 'New conversation'} subtitle="Study & Learn" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: space.lg, gap: space.xl, paddingBottom: space.xl }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: busy })}>
          {!messages.length && (
            <View style={{ paddingVertical: 32, gap: 12 }}>
              <Text variant="eyebrow">Study & Learn</Text>
              <Text variant="title">How can I help you understand Ghanaian law?</Text>
              <Text variant="muted">Research your materials and the approved Knowledge library. Optional web search covers official Ghanaian and public international-law sources.</Text>
            </View>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m}>
              {m.role === 'assistant' && !(busy && m.id === last?.id) ? (
                <View style={{ flexDirection: 'row', gap: 4, marginLeft: -6 }}>
                  <MessageAction icon="copy-outline" label="Copy response" onPress={() => void Clipboard.setStringAsync(messageText(m)).then(() => Alert.alert('Copied.'))} />
                  <MessageAction icon="bookmark-outline" label="Save response" onPress={() => void save(m.id)} />
                  <MessageAction
                    icon={speech.speakingId === m.id ? 'stop-circle-outline' : 'volume-high-outline'}
                    label={speech.speakingId === m.id ? 'Stop reading' : 'Read aloud'}
                    active={speech.speakingId === m.id}
                    onPress={() =>
                      speech.speakingId === m.id
                        ? speech.stop()
                        : void speech.speak(m.id, messageText(m)).catch((e) => Alert.alert('Speech unavailable', e instanceof Error ? e.message : 'Please try again.'))
                    }
                  />
                  {m.id === last?.id ? <MessageAction icon="refresh" label="Regenerate response" disabled={busy} onPress={() => void regenerate(requestBody())} /> : null}
                </View>
              ) : null}
            </MessageBubble>
          ))}
          {status === 'submitted' && <Thinking label="Considering your question…" />}
          {error ? <Text variant="small" style={{ color: colors.destructive }}>{error.message}</Text> : null}
        </ScrollView>

        <View style={{ paddingHorizontal: space.md, paddingBottom: space.sm, gap: 8 }}>
          {speech.speakingId ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text variant="small" style={{ flex: 1 }}>{speech.loading ? 'Preparing spoken response…' : 'Spoken response'}</Text>
              {!speech.loading && <MessageAction icon={speech.paused ? 'play' : 'pause'} label={speech.paused ? 'Resume speech' : 'Pause speech'} onPress={speech.togglePause} />}
              <MessageAction icon="stop" label="Stop speech" onPress={speech.stop} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Switch value={webSearch} onValueChange={setWebSearch} trackColor={{ true: colors.goldDeep }} accessibilityLabel="Search public legal sources" />
            <Text variant="small">Search public legal sources</Text>
          </View>
          {webSearch ? (
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              maxLength={1500}
              placeholder="Public search terms — omit confidential names or facts"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Public legal search terms"
              style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.card, color: colors.foreground, padding: 10, fontFamily: fonts.sans, fontSize: 15 }}
            />
          ) : null}
          <Composer
            value={text}
            onChange={setText}
            onSubmit={() => void submit()}
            onStop={() => void stop()}
            busy={busy}
            placeholder="Ask a question about Ghanaian law…"
            maxLength={12000}
            status={statusLine}
            tools={
              <>
                <MessageAction icon="attach" label="Attach saved document" active={documentIds.length > 0} onPress={() => setPicking(true)} />
                <MicButton recording={dictation.recording} transcribing={dictation.transcribing} onPress={() => void toggleRecording()} />
              </>
            }
          />
          <Text variant="small" style={{ textAlign: 'center' }}>Uploaded content is not independently verified law. Apply professional judgement.</Text>
        </View>
      </KeyboardAvoidingView>

      <DocumentPicker visible={picking} documents={documents} selected={documentIds} onChange={setDocumentIds} onClose={() => setPicking(false)} />
    </SafeAreaView>
  );
}

/** Choose up to four private uploads to ground the next answer. */
function DocumentPicker({
  visible,
  documents,
  selected,
  onChange,
  onClose,
}: {
  visible: boolean;
  documents: UserDocument[];
  selected: string[];
  onChange: (ids: string[]) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background, padding: space.xl, gap: space.md }}>
        <Text variant="heading">Attach saved documents</Text>
        <Text variant="muted">Choose up to four of your private uploads. Upload new documents from the Library tab.</Text>
        <ScrollView style={{ flex: 1 }}>
          {documents.map((d) => {
            const on = selected.includes(d.id);
            return (
              <Pressable
                key={d.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => onChange(on ? selected.filter((x) => x !== d.id) : [...selected, d.id].slice(0, 4))}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.goldDeep : colors.muted} />
                <Text style={{ flex: 1 }} numberOfLines={2}>{d.name}</Text>
              </Pressable>
            );
          })}
          {!documents.length && <Text variant="muted">No documents uploaded yet.</Text>}
        </ScrollView>
        <Button title="Done" onPress={onClose} />
      </View>
    </Modal>
  );
}
